import { layoutFilm, toSeconds } from '#film';
import { listScriptWords, listSourceWords, readScript } from '#speech';

import type { Film, PlacedClip, Source } from '#film';
import type { ScriptWord, SourceWord, Transcripts } from '#speech';

/** everything a tool works with */
export interface Workbench {
  film: Film;
  /** what is said and seen in the sources, by fingerprint */
  transcripts: Transcripts;
  /** loudness of the sources, by fingerprint */
  levels: Record<string, Uint8Array>;
  /** asks a model that sees and hears about a part of a source, in seconds */
  watch: (
    source: Source,
    request: { question: string; start: number; end: number },
  ) => Promise<string>;
}

/** words as Claude names them: what they are, and about where */
export interface Phrase {
  recording: string;
  /** number of the first word, which may be a little off */
  word: number;
  /** the words themselves, which have to be right */
  text: string;
}

/** place at which a phrase is said */
export interface FoundPhrase {
  source: Source;
  words: SourceWord[];
}

/** moment of a source */
export interface SourceMoment {
  /** name such as `source-1` */
  source: string;
  /** frame of the recording itself, not of the film */
  frame: number;
}

/** words around a place that is shown when a phrase is not found */
const CONTEXT_WORDS = 12;

const SECONDS_PER_MINUTE = 60;

/** signs of the seconds in a written time, such as `04.5` */
const SECONDS_WIDTH = 4;

/** something Claude asked for that cannot be done, with a hint how to do it */
export class ToolError extends Error {}

/**
 * finds a source by its name in the film
 * @param film film to look in
 * @param id name such as `source-1`
 * @returns recording, sound or picture with that name
 * @throws {ToolError} when there is none
 */
export function findSource(film: Film, id: string): Source {
  const source = film.sources.find((candidate) => candidate.id === id);

  if (!source) {
    const known = film.sources.map((other) => `${other.id} (${other.name})`);

    throw new ToolError(
      `There is no recording ${id}. There are: ${known.join(', ')}.`,
    );
  }

  return source;
}

/**
 * lists the words of a source
 * @param bench film with its transcripts
 * @param source recording that somebody listened to
 * @returns words with their frames
 * @throws {ToolError} when nobody listened to it yet
 */
export function listWords(bench: Workbench, source: Source): SourceWord[] {
  const transcript = bench.transcripts[source.key];

  if (!transcript) {
    throw new ToolError(
      `${source.id} (${source.name}) was not listened to yet. Ask the person to press Listen beside it in the library.`,
    );
  }

  return listSourceWords(source, transcript, bench.film.rate);
}

/**
 * finds words by what they are, closest to where they are expected
 * @param bench film with its transcripts
 * @param phrase words to find
 * @returns words in their source
 * @throws {ToolError} when they are not said there, with the words that are
 */
export function findPhrase(bench: Workbench, phrase: Phrase): FoundPhrase {
  const source = findSource(bench.film, phrase.recording);
  const words = listWords(bench, source);
  const wanted = reduce(phrase.text);
  // one letter after the other, each with the word it belongs to
  const letters = words.map(({ shown }) => reduce(shown));
  const starts: number[] = [];
  let length = 0;

  for (const letter of letters) {
    starts.push(length);
    length += letter.length;
  }

  const text = letters.join('');
  const found = starts
    .map((start, first) => ({ first, end: start + wanted.length, start }))
    .filter(({ start }) => wanted !== '' && text.startsWith(wanted, start))
    .map(({ first, end }) => ({
      first,
      last: end === length ? words.length : starts.indexOf(end, first),
    }))
    // the last word has to be a whole one as well
    .filter(({ last }) => last > 0)
    .toSorted(
      (a, b) =>
        Math.abs(a.first - phrase.word) - Math.abs(b.first - phrase.word),
    )
    .at(0);

  if (!found) {
    const from = Math.max(0, phrase.word - CONTEXT_WORDS);
    const near = words
      .slice(from, phrase.word + CONTEXT_WORDS)
      .map(({ shown }) => shown)
      .join('');

    throw new ToolError(
      `"${phrase.text}" is not said as whole words in ${source.id}. From word ${from} on it says: "${near.trim()}".`,
    );
  }

  return {
    source,
    words: words.slice(found.first, found.last),
  };
}

/**
 * finds words in the film, with the clips that show them
 * @param bench film with its transcripts
 * @param phrase words to find
 * @returns words as the script shows them, also those that are cut out
 */
export function findInScript(bench: Workbench, phrase: Phrase): ScriptWord[] {
  const { source, words } = findPhrase(bench, phrase);
  const indexes = new Set(words.map(({ index }) => index));

  return listScriptWords(readScript(bench.film, bench.transcripts)).filter(
    (word) => word.source === source.id && indexes.has(word.index),
  );
}

/**
 * finds the clip that shows a moment
 * @param film film to look in
 * @param moment moment of a source
 * @returns clip with its place in the film
 * @throws {ToolError} when the film does not show it
 */
export function findShown(film: Film, moment: SourceMoment): PlacedClip {
  const placed = layoutFilm(film).clips.find(
    ({ clip }) =>
      clip.source === moment.source &&
      moment.frame >= clip.in &&
      moment.frame < clip.out,
  );

  if (!placed) {
    const { name } = findSource(film, moment.source);

    throw new ToolError(
      `The film does not show this moment of ${name}. Read the script again.`,
    );
  }

  return placed;
}

/**
 * finds where in the film a moment is, or was before it was cut
 * @param film film to look in
 * @param moment moment of a source
 * @returns film frame, the start of what follows when the moment is cut out
 */
export function locate(film: Film, moment: SourceMoment): number {
  const { clips } = layoutFilm(film);
  const own = clips.filter(({ clip }) => clip.source === moment.source);
  const placed =
    own.find(
      ({ clip }) => moment.frame >= clip.in && moment.frame < clip.out,
    ) ?? own.find(({ clip }) => clip.in >= moment.frame);

  return placed
    ? placed.start + Math.max(0, moment.frame - placed.clip.in)
    : (own.at(-1)?.end ?? 0);
}

/**
 * writes a position the way people read it
 * @param frames position in frames
 * @param film film with the frame rate
 * @returns minutes and seconds such as `1:04.5`
 */
export function writeTime(frames: number, film: Film): string {
  // rounded first, so 59.96 seconds are a minute
  const seconds = Number(toSeconds(frames, film.rate).toFixed(1));
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);

  return `${minutes}:${(seconds % SECONDS_PER_MINUTE).toFixed(1).padStart(SECONDS_WIDTH, '0')}`;
}

/**
 * reduces a text to what is heard of it
 * @param text words with signs
 * @returns letters and numbers without anything between them
 */
function reduce(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}]/gu, '');
}
