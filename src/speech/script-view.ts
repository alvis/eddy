import { findTake, isOutdated, layoutFilm, listMissingLines } from '#film';

import { listSourceWords } from './source-words';

import type { Film, Line, PlacedClip, Source } from '#film';

import type { SourceWord } from './source-words';
import type { Transcript } from './transcript';

/** transcripts by the fingerprint of their source */
export type Transcripts = Record<string, Transcript>;

/** word of the film, or one that was cut out beside it */
export interface ScriptWord extends SourceWord {
  source: string;
  /** clip that shows it, absent when it is cut out */
  clip?: string;
  /** film frame it begins at, absent when it is cut out */
  frame?: number;
}

/** part of the film in which one thing is said */
export interface Passage {
  /** name that stays the same while the passage is edited */
  id: string;
  /** first film frame */
  start: number;
  source: Source;
  /** line of the script that is said */
  line?: Line;
  /** whether the line got other words after it was recorded */
  isOutdated: boolean;
  /** whether the recording was listened to */
  isRead: boolean;
  words: ScriptWord[];
}

/** line of the script that is not in the film yet */
export interface MissingLine {
  id: string;
  line: Line;
}

/** film as a text */
export type ScriptItem = MissingLine | Passage;

/** words after which a passage ends with the sentence */
const LONG_PASSAGE = 40;

/** pause in seconds after which a new thought begins */
const LONG_PAUSE = 1;

const SENTENCE_END = /[.!?…。！？؟।]["'”’»)\]]*\s*$/u;

/**
 * reads a film as a text
 * @param film film to read
 * @param transcripts what is said in its sources
 * @returns passages in film order, with the lines that are still missing between them
 */
export function readScript(film: Film, transcripts: Transcripts): ScriptItem[] {
  const passages: Passage[] = [];
  let previous: PlacedClip | undefined;

  for (const placed of layoutFilm(film).clips) {
    const { clip, source, start } = placed;
    const take = findTake(film, clip);
    const line = film.lines.find(({ id }) => id === take?.line);
    const words = readClip(film, placed, transcripts);

    if (
      previous?.source === source &&
      previous.clip.out <= clip.in &&
      passages.at(-1)!.line === line
    ) {
      passages.at(-1)!.words.push(...words);
    } else {
      passages.push({
        id: clip.id,
        start,
        source,
        line,
        isOutdated: take !== undefined && isOutdated(film, take),
        isRead: transcripts[source.key] !== undefined || !source.hasSound,
        words,
      });
    }

    previous = placed;
  }

  return addMissingLines(
    film,
    passages.flatMap((passage) => splitPassage(film, passage)),
  );
}

/**
 * lists all words of a film in the order they are read
 * @param items film as a text
 * @returns words, also those that are cut out
 */
export function listScriptWords(items: ScriptItem[]): ScriptWord[] {
  return items.flatMap((item) => ('words' in item ? item.words : []));
}

/**
 * finds the words of a clip and the ones that were cut out beside it
 * @param film film the clip belongs to
 * @param placed clip with its place in the film
 * @param transcripts what is said in the sources
 * @returns words in the order they are said
 */
function readClip(
  film: Film,
  placed: PlacedClip,
  transcripts: Transcripts,
): ScriptWord[] {
  const { clip, source, start } = placed;
  const transcript = transcripts[source.key];

  if (!transcript) {
    return [];
  }

  // words that no clip shows belong to the clip before them, or to the first one
  const others = film.clips.filter(
    (other) => other.source === clip.source && other !== clip,
  );
  const isFirst = others.every((other) => other.in >= clip.in);
  const next = Math.min(
    ...others.filter((other) => other.in >= clip.in).map((other) => other.in),
  );
  const take = findTake(film, clip);
  const from = Math.max(isFirst ? 0 : clip.in, take?.in ?? 0);
  const to = Math.min(next, take?.out ?? Infinity);

  return listSourceWords(source, transcript, film.rate)
    .map((word) => ({ word, middle: getMiddle(word) }))
    .filter(
      ({ middle }) =>
        (middle >= clip.in && middle < clip.out) ||
        (middle >= from && middle < to),
    )
    .map(({ word, middle }) => ({
      ...word,
      source: source.id,
      ...(middle >= clip.in &&
        middle < clip.out && {
          clip: clip.id,
          frame: start + Math.max(0, word.heard.in - clip.in),
        }),
    }));
}

/**
 * divides a long passage where a sentence ends
 * @param film film it belongs to
 * @param passage passage to divide
 * @returns passages that can be read at a glance
 */
function splitPassage(film: Film, passage: Passage): Passage[] {
  const pause = (LONG_PAUSE * film.rate.num) / film.rate.den;
  const parts: ScriptWord[][] = [[]];

  for (const [index, word] of passage.words.entries()) {
    const part = parts.at(-1)!;
    const before = part.at(-1);
    const isPause =
      before !== undefined &&
      passage.words[index]!.heard.in - before.heard.out >= pause;

    if (
      before &&
      SENTENCE_END.test(before.shown) &&
      (isPause || part.length >= LONG_PASSAGE)
    ) {
      parts.push([word]);
    } else {
      part.push(word);
    }
  }

  return parts.map((words, index) => ({
    ...passage,
    id: index === 0 ? passage.id : `${passage.id}:${words[0]!.index}`,
    start:
      index === 0
        ? passage.start
        : (words.find(({ clip }) => clip)?.frame ??
          findEnd(parts.slice(0, index).flat(), passage.start)),
    words,
  }));
}

/**
 * finds where words end in the film
 * @param words words, of which some may be cut out
 * @param start film frame that counts when all of them are
 * @returns film frame after the last word that is shown
 */
function findEnd(words: ScriptWord[], start: number): number {
  const last = words.findLast(({ clip }) => clip);

  return last ? last.frame! + last.heard.out - last.heard.in : start;
}

/**
 * puts the lines that are not recorded where the script wants them
 * @param film film with the script
 * @param passages passages in film order
 * @returns passages and lines
 */
function addMissingLines(film: Film, passages: Passage[]): ScriptItem[] {
  const items: ScriptItem[] = [...passages];

  for (const line of listMissingLines(film)) {
    const order = film.lines.indexOf(line);
    const before = items.findLastIndex(
      (item) => item.line && film.lines.indexOf(item.line) < order,
    );
    const after = items.findIndex(
      (item) => item.line && film.lines.indexOf(item.line) > order,
    );

    items.splice(
      before >= 0 ? before + 1 : after >= 0 ? after : items.length,
      0,
      {
        id: line.id,
        line,
      },
    );
  }

  return items;
}

/**
 * finds the middle of a word, which decides where it belongs
 * @param word word with the frames it is heard in
 * @returns source frame
 */
function getMiddle(word: SourceWord): number {
  return (word.heard.in + word.heard.out) / 2;
}
