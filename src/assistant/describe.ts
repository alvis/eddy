import { layoutFilm, listMissingLines, toFrames } from '#film';
import { readScript } from '#speech';

import { findSource, writeTime } from './workbench';

import type { Film, Source } from '#film';
import type { Passage, ScriptWord, SourceWord } from '#speech';

import type { Workbench } from './workbench';

/** a number stands before every so many words, so Claude can count from it */
const NUMBER_DISTANCE = 8;

/** words of a long cut that are written out, the rest is only counted */
const LONGEST_CUT = 12;

/** what each kind of file is called */
const KINDS: Record<Source['kind'], string> = {
  video: 'video',
  audio: 'sound',
  image: 'picture',
};

/**
 * writes the film as a text that Claude can edit
 * @param bench film with its transcripts
 * @returns recordings, script and everything on the other layers
 */
export function describeFilm(bench: Workbench): string {
  const { film, transcripts } = bench;
  const { frames, clips } = layoutFilm(film);
  const items = readScript(film, transcripts);

  return [
    `Film "${film.name}", ${writeTime(frames, film)} long, ${clips.length} clips, ${film.size.width}x${film.size.height}.`,
    describeLayers(film),
    describeSources(bench),
    'Script, in the order of the film. [12] is the number of the next word in its recording. {words} are cut out and can be brought back. <words> are fillers that are still in the film.',
    ...items.map((item, index) =>
      [
        // a long line has several passages, but only one heading
        ...(item.line?.heading && item.line !== items[index - 1]?.line
          ? [`## ${item.line.heading}`]
          : []),
        'words' in item
          ? describePassage(film, item)
          : `(${item.line.id}, not recorded yet) ${item.line.text}`,
      ].join('\n'),
    ),
    items.length === 0 ? 'The film is still empty.' : '',
    describeExtras(film),
  ]
    .filter((part) => part !== '')
    .join('\n\n');
}

/**
 * writes everything that is said and seen in a source
 * @param bench film with its transcripts
 * @param source source to describe
 * @param words words to write
 * @returns text with word numbers, and scenes with their seconds
 */
export function describeSource(
  bench: Workbench,
  source: Source,
  words: SourceWord[],
): string {
  const scenes = bench.transcripts[source.key]?.scenes ?? [];
  const from = words.at(0)?.in ?? 0;
  const to = words.at(-1)?.out ?? Infinity;

  return [
    `Said in ${source.id} (${source.name}):`,
    words.length > 0
      ? writeWords(words.map((word) => ({ ...word, isCut: false })))
      : 'Nobody speaks.',
    'Seen:',
    ...scenes
      .filter(
        ({ start, end }) =>
          toFrames(end, bench.film.rate) > from &&
          toFrames(start, bench.film.rate) < to,
      )
      .map(({ start, end, seen }) => `${start} s to ${end} s: ${seen}`),
  ].join('\n');
}

/**
 * writes one passage of the script
 * @param film film it belongs to
 * @param passage passage to write
 * @returns place and words
 */
function describePassage(film: Film, passage: Passage): string {
  const { line, start, source, words, isRead, isOutdated } = passage;
  const facts = [
    writeTime(start, film),
    source.id,
    ...(line ? [line.id] : []),
    ...(isOutdated ? [`has to be recorded again as "${line!.text}"`] : []),
  ];
  const text = isRead ? 'Nobody speaks.' : 'Nobody listened to it yet.';

  return `(${facts.join(', ')}) ${words.length > 0 ? writeWords(words.map((word) => ({ ...word, isCut: !isInFilm(word) }))) : text}`;
}

/**
 * writes words with their numbers
 * @param words words in the order they are said
 * @returns text in which cut words and fillers are marked
 */
function writeWords(words: Array<SourceWord & { isCut: boolean }>): string {
  const runs: Array<typeof words> = [];

  for (const word of words) {
    const run = runs.at(-1);

    if (run?.[0]!.isCut === word.isCut) {
      run.push(word);
    } else {
      runs.push([word]);
    }
  }

  return runs.map(writeRun).join(' ');
}

/**
 * writes words that are all in the film or all cut out
 * @param run words that follow each other
 * @returns text, only the count for a long cut
 */
function writeRun(run: Array<SourceWord & { isCut: boolean }>): string {
  const { isCut, index } = run[0]!;

  if (isCut && run.length > LONGEST_CUT) {
    return `{[${index}] ${run.length} words}`;
  }

  const text = run.map(writeWord).join('').trimEnd();

  return isCut ? `{${text}}` : text;
}

/**
 * writes one word
 * @param word word to write
 * @param position its place after the last cut
 * @returns word, with its number from time to time
 */
function writeWord(
  word: SourceWord & { isCut: boolean },
  position: number,
): string {
  const { index, shown, isFiller, isCut } = word;
  const number = position % NUMBER_DISTANCE === 0 ? `[${index}]` : '';

  return `${number}${isFiller && !isCut ? shown.replace(/^\S+/, '<$&>') : shown}`;
}

/**
 * tells whether the film shows a word
 * @param word word of the script
 * @returns whether a clip shows it
 */
function isInFilm(word: ScriptWord): boolean {
  return word.clip !== undefined;
}

/**
 * lists the layers
 * @param film film to describe
 * @returns one line
 */
function describeLayers(film: Film): string {
  const layers = film.tracks.map(
    ({ id, name, isLocked, isHidden, isMuted, gain }) =>
      [
        `${id} "${name}"`,
        ...(isLocked ? ['locked by the person'] : []),
        ...(isHidden ? ['hidden'] : []),
        ...(isMuted ? ['muted'] : []),
        ...(gain ? [`${gain} dB`] : []),
      ].join(' '),
  );

  return `Layers from top to bottom: ${layers.join(', ')}.`;
}

/**
 * lists the files
 * @param bench film with its transcripts
 * @returns one line for each file
 */
function describeSources(bench: Workbench): string {
  const { film, transcripts } = bench;

  return [
    'Recordings:',
    ...film.sources.map(({ id, name, kind, frames, key, hasSound }) =>
      [
        `${id} "${name}", ${KINDS[kind]}`,
        ...(frames ? [writeTime(frames, film)] : []),
        ...(hasSound ? [] : ['without sound']),
        ...(Object.hasOwn(transcripts, key) ? [] : ['not listened to yet']),
      ].join(', '),
    ),
  ].join('\n');
}

/**
 * lists transitions, screens, sounds and zooms
 * @param film film to describe
 * @returns one line for each, nothing when there are none
 */
function describeExtras(film: Film): string {
  const { clips, pieces, zooms } = layoutFilm(film);
  const missing = listMissingLines(film).length;

  return [
    ...clips
      .filter(({ join }) => join)
      .map(
        ({ start, join }) =>
          `Transition at ${writeTime(start, film)}: ${join!.kind}.`,
      ),
    ...pieces.map(({ piece, source, start, end }) => {
      const { name } = findSource(film, source.id);
      const facts = [
        piece.track,
        ...(piece.place ? [piece.place] : []),
        ...(piece.gain === undefined ? [] : [`${piece.gain} dB`]),
      ];

      return `${piece.id} at ${writeTime(start, film)} to ${writeTime(end, film)}: ${source.id} "${name}" (${facts.join(', ')}).`;
    }),
    ...zooms.map(
      ({ zoom, start, end }) =>
        `${zoom.id} at ${writeTime(start, film)} to ${writeTime(end, film)}: zoom ${zoom.scale} times.`,
    ),
    ...(missing > 0 ? [`${missing} lines are not recorded yet.`] : []),
  ].join('\n');
}
