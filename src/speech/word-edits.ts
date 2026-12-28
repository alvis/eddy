import { applyEdit, findTake, toFrames } from '#film';

import { getCutRange, listSourceWords } from './source-words';

import type { Clip, Edit, EditOf, Film, SourceRange } from '#film';

import type { ScriptWord, Transcripts } from './script-view';
import type { SourceWord } from './source-words';

/** seconds between two parts that are worth another cut, less is only a breath */
const SHORT_GAP = 0.5;

/** words that follow each other in one source */
interface Run {
  source: string;
  /** clip that shows them, absent when they are cut out */
  clip?: string;
  first: number;
  last: number;
}

/**
 * cuts words out of the film
 * @param film film to change
 * @param transcripts what is said in its sources
 * @param words words to cut, those that are cut already do not matter
 * @returns edits, none when nothing would change
 */
export function cutWords(
  film: Film,
  transcripts: Transcripts,
  words: ScriptWord[],
): Edit[] {
  const runs = findRuns(words.filter(({ clip }) => clip !== undefined));

  return film.clips
    .map((clip) => ({
      type: 'cutRanges' as const,
      source: clip.source,
      clip: clip.id,
      ranges: runs
        .filter((run) => run.clip === clip.id)
        .map((run) =>
          findCut(getWords(film, transcripts, run.source), run, clip),
        ),
    }))
    .filter(({ ranges }) => ranges.length > 0);
}

/**
 * finds the frames to cut out of a clip
 * @param all all words of the source
 * @param run words to cut
 * @param clip clip that shows them
 * @returns range that leaves no silence over at the edge of the clip
 */
function findCut(all: SourceWord[], run: Run, clip: Clip): SourceRange {
  const { first, last } = run;
  const range = getCutRange(all, first, last);
  const isInside = (word?: SourceWord): boolean =>
    word !== undefined && word.heard.out > clip.in && word.heard.in < clip.out;

  return {
    in: isInside(all[first - 1]) ? range.in : clip.in,
    out: isInside(all[last + 1]) ? range.out : clip.out,
  };
}

/**
 * brings words back that were cut out, together with short pauses beside them
 * @param film film to change
 * @param transcripts what is said in its sources
 * @param words words to show, those that are shown already do not matter
 * @returns edits, none when nothing would change
 */
export function restoreWords(
  film: Film,
  transcripts: Transcripts,
  words: ScriptWord[],
): Edit[] {
  const edits: Edit[] = [];
  let current = film;

  for (const run of findRuns(words.filter(({ clip }) => clip === undefined))) {
    const edit = findRestore(current, transcripts, run);

    if (!edit) {
      continue;
    }

    edits.push(edit);
    // the next words may lie beside a clip that has just grown
    current = applyEdit(current, edit);
  }

  return edits;
}

/**
 * finds the frames to show again
 * @param film film to change
 * @param transcripts what is said in its sources
 * @param run words to bring back
 * @returns edit, or nothing when no clip of the source is left
 */
function findRestore(
  film: Film,
  transcripts: Transcripts,
  run: Run,
): EditOf<'restoreRange'> | undefined {
  const { source, first, last } = run;
  const all = getWords(film, transcripts, source);
  const range = { in: all[first]!.in, out: all[last]!.out };
  const clips = film.clips
    .filter((clip) => clip.source === source)
    .toSorted((a, b) => a.in - b.in);
  const before = clips.findLast((clip) => clip.in <= range.in);
  const after = clips.find((clip) => clip.in > range.in);
  const neighbor = before ?? after;
  // a word that stays cut keeps its place between two cuts
  const isJoined = (word?: SourceWord): boolean =>
    !word || isShown(film, source, word);

  if (
    before &&
    isJoined(all[first - 1]) &&
    isNear(film, before.out, range.in)
  ) {
    range.in = before.out;
  }

  if (after && isJoined(all[last + 1]) && isNear(film, range.out, after.in)) {
    range.out = after.in;
  }

  return neighbor && { type: 'restoreRange', clip: neighbor.id, range };
}

/**
 * plans other words for a part of the film, which are then recorded
 * @param film film to change
 * @param transcripts what is said in its sources
 * @param change what to change
 * @param change.words words that are said now
 * @param change.text words to say instead
 * @returns edits that make the part a line of the script, none when the words are cut
 */
export function changeWords(
  film: Film,
  transcripts: Transcripts,
  change: { words: ScriptWord[]; text: string },
): Edit[] {
  const [run] = findRuns(change.words.filter(({ clip }) => clip !== undefined));
  const clip = film.clips.find(({ id }) => id === run?.clip);

  if (!run || !clip) {
    return [];
  }

  const all = getWords(film, transcripts, run.source);
  const range = {
    in: Math.max(clip.in, all[run.first]!.in),
    out: Math.min(clip.out, all[run.last]!.out),
  };
  const ids = film.lines.map(({ id }) => Number(id.replace(/^\D+/, '')));

  return [
    // the end first, as the part before a split keeps its name
    { type: 'splitClip', clip: clip.id, at: range.out },
    { type: 'splitClip', clip: clip.id, at: range.in },
    {
      type: 'addLines',
      lines: [{ text: change.text }],
      index: findLinePosition(film, clip.id),
    },
    {
      type: 'addTake',
      take: {
        line: `line-${Math.max(0, ...ids) + 1}`,
        source: run.source,
        ...range,
        text: change.words
          .map(({ shown }) => shown)
          .join('')
          .trim(),
      },
    },
  ];
}

/**
 * groups words that follow each other
 * @param words words in the order of the text
 * @returns runs of words that can be cut or brought back together
 */
function findRuns(words: ScriptWord[]): Run[] {
  const runs: Run[] = [];

  for (const { source, clip, index } of words) {
    const last = runs.at(-1);

    if (
      last?.source === source &&
      last.clip === clip &&
      last.last + 1 === index
    ) {
      last.last = index;
    } else {
      runs.push({ source, clip, first: index, last: index });
    }
  }

  return runs;
}

/**
 * finds the words of a source
 * @param film film the source belongs to
 * @param transcripts what is said in its sources
 * @param id source to look at
 * @returns words with their frames
 */
function getWords(
  film: Film,
  transcripts: Transcripts,
  id: string,
): SourceWord[] {
  const source = film.sources.find((candidate) => candidate.id === id)!;

  return listSourceWords(source, transcripts[source.key]!, film.rate);
}

/**
 * tells whether a word is in the film
 * @param film film to look at
 * @param source source the word is said in
 * @param word word to find
 * @returns whether a clip shows it
 */
function isShown(film: Film, source: string, word: SourceWord): boolean {
  const middle = (word.heard.in + word.heard.out) / 2;

  return film.clips.some(
    (clip) => clip.source === source && clip.in <= middle && clip.out > middle,
  );
}

/**
 * tells whether only a breath lies between two moments
 * @param film film with the frame rate
 * @param from first moment in source frames
 * @param to second moment in source frames
 * @returns whether both can be shown without a cut
 */
function isNear(film: Film, from: number, to: number): boolean {
  return to - from <= toFrames(SHORT_GAP, film.rate);
}

/**
 * finds where a new line goes, so that the script has the order of the film
 * @param film film with the script
 * @param clip clip the line is about
 * @returns position in the script
 */
function findLinePosition(film: Film, clip: string): number {
  const index = film.clips.findIndex(({ id }) => id === clip);
  const orders = film.clips
    .slice(0, index)
    .map((other) => findTake(film, other)?.line)
    .map((line) => film.lines.findIndex(({ id }) => id === line));

  return Math.max(-1, ...orders) + 1;
}
