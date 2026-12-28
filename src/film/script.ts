import type { Clip, Film, Line, Take } from './types';

/** word of a line, with the signs and spaces after it */
export interface Word {
  /** the word without punctuation, empty for signs at the start of a line */
  text: string;
  /** everything until the next word, so all of them together are the line */
  shown: string;
}

/** time one letter takes to say, in seconds */
const LETTER_SECONDS = 0.075;

/** time one sign takes in scripts that write whole syllables or words with it */
const SYLLABLE_SECONDS = 0.2;

/** time between two words */
const WORD_SECONDS = 0.05;

/** breath at a comma, and at the end of a sentence */
const COMMA_SECONDS = 0.2;
const SENTENCE_SECONDS = 0.4;

const SYLLABLES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
const LETTERS = /[\p{L}\p{N}]/gu;
const COMMAS = /[,;:،؛、，；：]/u;
const SENTENCE_ENDS = /[.!?…。！？؟।]/u;

/**
 * splits a line into its words, also in languages that write no spaces
 * @param text line to split
 * @param language language of the line, found from the letters when it is not set
 * @returns words that together are exactly the line
 */
export function splitWords(text: string, language?: string): Word[] {
  const segments = new Intl.Segmenter(language, { granularity: 'word' });
  const words: Word[] = [];

  for (const { segment, isWordLike } of segments.segment(text)) {
    const last = words.at(-1);

    if (isWordLike || !last) {
      words.push({ text: isWordLike ? segment : '', shown: segment });
    } else {
      last.shown += segment;
    }
  }

  return words;
}

/**
 * estimates how long the voice is heard while somebody says some words
 * @param shown words with their punctuation
 * @returns duration in seconds, without the breaths between sentences
 */
export function estimateSpeech(shown: string): number {
  const syllables = shown.match(SYLLABLES)?.length ?? 0;
  const letters = (shown.match(LETTERS)?.length ?? 0) - syllables;

  return syllables * SYLLABLE_SECONDS + letters * LETTER_SECONDS;
}

/**
 * tells how long a speaker breathes after a word
 * @param word word to look at
 * @param word.shown word with the signs after it
 * @returns duration in seconds
 */
export function estimateBreath({ shown }: Word): number {
  return SENTENCE_ENDS.test(shown)
    ? SENTENCE_SECONDS
    : COMMAS.test(shown)
      ? COMMA_SECONDS
      : WORD_SECONDS;
}

/**
 * estimates how long some words take to say at a calm pace
 * @param shown words with their punctuation
 * @returns duration in seconds
 */
export function estimateSeconds(shown: string): number {
  return splitWords(shown).reduce(
    (sum, word) => sum + estimateBreath(word),
    estimateSpeech(shown),
  );
}

/**
 * finds the take a clip shows, also after the clip was trimmed or split
 * @param film film to look in
 * @param clip clip of the main lane
 * @returns take that shares the most frames with it, if there is one
 */
export function findTake(film: Film, clip: Clip): Take | undefined {
  return film.takes
    .filter(({ source }) => source === clip.source)
    .map((take) => ({
      take,
      shared: Math.min(take.out, clip.out) - Math.max(take.in, clip.in),
    }))
    .filter(({ shared }) => shared > 0)
    .toSorted((a, b) => b.shared - a.shared)
    .at(0)?.take;
}

/**
 * lists the lines that are not in the film yet
 * @param film film to look at
 * @returns lines without a clip, in the order of the script
 */
export function listMissingLines(film: Film): Line[] {
  const shown = new Set(film.clips.map((clip) => findTake(film, clip)?.line));

  return film.lines.filter(({ id }) => !shown.has(id));
}

/**
 * finds the clips around a line, whether it is in the film or not
 * @param film film to look in
 * @param line line of the script
 * @returns positions on the main lane where the line begins and ends
 */
export function findLineSpan(
  film: Film,
  line: string,
): { first: number; end: number } {
  const lines = film.clips.map((clip) => findTake(film, clip)?.line);
  const first = lines.indexOf(line);

  if (first >= 0) {
    return { first, end: lines.lastIndexOf(line) + 1 };
  }

  const orders = lines.map((id) => getOrder(film, id));
  const order = getOrder(film, line);
  const before = orders.findLastIndex((other) => other >= 0 && other < order);
  const after = orders.findIndex((other) => other > order);
  const position =
    before >= 0 ? before + 1 : after >= 0 ? after : film.clips.length;

  return { first: position, end: position };
}

/**
 * finds the position of a line in the script
 * @param film film to look in
 * @param line line to find, absent for footage without one
 * @returns position, below zero when the script does not have it
 */
function getOrder(film: Film, line?: string): number {
  return film.lines.findIndex(({ id }) => id === line);
}

/**
 * tells whether a line got other words after a take was recorded
 * @param film film to look at
 * @param take take to check
 * @returns whether the take says something else than the script
 */
export function isOutdated(film: Film, take: Take): boolean {
  const { text } = film.lines.find(({ id }) => id === take.line)!;

  return (
    take.text !== undefined &&
    normalizeWords(take.text) !== normalizeWords(text)
  );
}

/**
 * reduces a text to its words, as signs and capitals are not heard
 * @param text words with signs
 * @returns words in small letters
 */
function normalizeWords(text: string): string {
  return splitWords(text.normalize('NFKC').toLowerCase())
    .map((word) => word.text)
    .join(' ');
}
