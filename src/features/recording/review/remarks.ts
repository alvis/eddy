import { LEVEL_DECIBELS, LEVEL_MAX } from '#bridge';
import { estimateSeconds, LEVELS_PER_SECOND, toSeconds } from '#film';

import type { FrameRate, SourceRange } from '#film';

/** recording as far as it can be compared */
export interface ComparedTake extends SourceRange {
  /** loudness of its source, absent when it was not measured */
  levels?: Uint8Array;
  /** brightness of its picture between 0 and 1, absent without one */
  light?: number;
}

/** share of the sound that is surely quieter than the loudest words */
const LOUD_SHARE = 0.95;

/** quieter than any voice in front of a microphone, in decibels */
const SILENT = -48;

/** louder than this and the loudest syllables are cut off, in decibels */
const CUT_OFF = -0.5;

/** difference that is heard at a cut, in decibels */
const LOUDNESS_DISTANCE = 5;

/** difference that is seen at a cut, as a share of the brighter picture */
const LIGHT_DISTANCE = 0.15;

/**
 * says what matters about a recording before it is used
 * @param take recording
 * @param context what it is compared with
 * @param context.rate frame rate of the film
 * @param context.text words that were read, absent without a script
 * @param context.neighbor recording that is seen before or after it
 * @returns sentences, the most important ones first
 */
export function describeTake(
  take: ComparedTake,
  context: { rate: FrameRate; text?: string; neighbor?: ComparedTake },
): string[] {
  const { rate, text, neighbor } = context;
  const seconds = toSeconds(take.out - take.in, rate).toFixed(1);
  const loudness = getLoudness(take, rate);
  const peak = getLoudness(take, rate, 1);
  const usual = neighbor && getLoudness(neighbor, rate);

  return [
    loudness !== undefined && loudness < SILENT && 'No voice was heard.',
    peak !== undefined && peak > CUT_OFF && 'Too loud in places.',
    text
      ? `${seconds} s, planned ${estimateSeconds(text).toFixed(1)} s.`
      : `${seconds} s.`,
    ...compareLight(take.light, neighbor?.light),
    ...compareLoudness(loudness, usual),
  ].filter((remark) => remark !== false);
}

/**
 * compares the pictures of two recordings
 * @param light brightness of the new one
 * @param usual brightness of the other one
 * @returns sentence when the difference is seen
 */
function compareLight(light?: number, usual?: number): string[] {
  if (light === undefined || usual === undefined) {
    return [];
  }

  const difference = (light - usual) / Math.max(light, usual, Number.EPSILON);

  return Math.abs(difference) < LIGHT_DISTANCE
    ? []
    : [
        difference < 0
          ? 'Darker than the clip beside it.'
          : 'Brighter than the clip beside it.',
      ];
}

/**
 * compares the voices of two recordings
 * @param loudness loudness of the new one, in decibels
 * @param usual loudness of the other one
 * @returns sentence when the difference is heard
 */
function compareLoudness(loudness?: number, usual?: number): string[] {
  if (loudness === undefined || usual === undefined || loudness < SILENT) {
    return [];
  }

  const difference = loudness - usual;

  return Math.abs(difference) < LOUDNESS_DISTANCE
    ? []
    : [
        difference < 0
          ? 'Quieter than the clip beside it.'
          : 'Louder than the clip beside it.',
      ];
}

/**
 * measures how loud a voice is
 * @param take recording to measure
 * @param rate frame rate of the film
 * @param share share of the sound that is quieter
 * @returns loudness in decibels, nothing without a sound
 */
function getLoudness(
  take: ComparedTake,
  rate: FrameRate,
  share = LOUD_SHARE,
): number | undefined {
  const { levels, in: start, out } = take;
  const sorted = levels
    ?.slice(
      Math.floor(toSeconds(start, rate) * LEVELS_PER_SECOND),
      Math.ceil(toSeconds(out, rate) * LEVELS_PER_SECOND),
    )
    .toSorted();
  const level = sorted?.at(Math.floor((sorted.length - 1) * share));

  return level === undefined
    ? undefined
    : (level / LEVEL_MAX - 1) * LEVEL_DECIBELS;
}
