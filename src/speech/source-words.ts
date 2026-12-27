import { toFrames } from '#film';

import type { FrameRate, Source, SourceRange } from '#film';

import type { Transcript } from './transcript';

/** word of a source, with positions in source frames */
export interface SourceWord extends SourceRange {
  /** position in the transcript */
  index: number;
  /** the word with the signs and spaces after it */
  shown: string;
  isFiller: boolean;
  /** frames in which it is heard, while `in` and `out` hold the silence around it as well */
  heard: SourceRange;
}

/** seconds of silence that stay before a word, and after the last one */
const LEAD = 0.12;
const TAIL = 0.2;

/** words that were worked out before, as a transcript never changes in place */
const known = new WeakMap<Transcript, Map<string, SourceWord[]>>();

/**
 * works out which frames belong to each word
 * @param source source the words are said in
 * @param transcript words with their times
 * @param rate frame rate of the film
 * @returns words without gaps between them
 */
export function listSourceWords(
  source: Pick<Source, 'frames' | 'key'>,
  transcript: Transcript,
  rate: FrameRate,
): SourceWord[] {
  const versions = known.get(transcript) ?? new Map<string, SourceWord[]>();
  const version = [source.key, rate.num, rate.den].join(':');
  const words =
    versions.get(version) ?? placeInFrames(source, transcript, rate);

  versions.set(version, words);
  known.set(transcript, versions);

  return words;
}

/**
 * finds the frames to cut so that some words are gone and the rest still sounds natural
 * @param words all words of the source
 * @param first position of the first word to cut
 * @param last position of the last word to cut
 * @returns range of source frames
 */
export function getCutRange(
  words: SourceWord[],
  first: number,
  last: number,
): SourceRange {
  const before = words[first - 1]?.heard.out ?? 0;
  const pauseBefore = words[first]!.heard.in - before;
  const pauseAfter = (words[last + 1]?.heard.in ?? 0) - words[last]!.heard.out;

  // of the two pauses the longer one stays, as it may end a sentence
  return first > 0 && pauseAfter > pauseBefore
    ? {
        in: before + Math.floor(pauseBefore / 2),
        out: words[last]!.heard.out + Math.floor(pauseBefore / 2),
      }
    : { in: words[first]!.in, out: words[last]!.out };
}

/**
 * converts the times of a transcript to frames
 * @param source source the words are said in
 * @param transcript words with their times
 * @param rate frame rate of the film
 * @returns words with the frames that belong to them
 */
function placeInFrames(
  source: Pick<Source, 'frames'>,
  transcript: Transcript,
  rate: FrameRate,
): SourceWord[] {
  const { frames = Infinity } = source;
  const lead = toFrames(LEAD, rate);
  const heard = transcript.words.map(({ start, end }) => ({
    in: toFrames(start, rate),
    out: toFrames(end, rate),
  }));
  const borders = heard.map((word, index) => {
    const before = heard[index - 1]?.out ?? -Infinity;

    return Math.max(
      0,
      word.in - Math.min(lead, Math.floor((word.in - before) / 2)),
    );
  });

  return transcript.words.map(({ shown, isFiller = false }, index) => ({
    index,
    shown,
    isFiller,
    heard: heard[index]!,
    in: borders[index]!,
    out:
      borders[index + 1] ??
      Math.min(frames, heard[index]!.out + toFrames(TAIL, rate)),
  }));
}
