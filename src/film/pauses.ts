import { toFrames } from './time';

import type { EditOf, SourceRange } from './edits/types';
import type { Film, FrameRate, Source } from './types';

/** quiet part of a sound, in seconds */
export interface Silence {
  start: number;
  end: number;
}

/** how pauses are cut */
export interface PauseOptions {
  /** seconds left before speech begins */
  lead?: number;
  /** seconds left after speech ends, longer as words fade out */
  tail?: number;
  /** pauses shorter than this stay, as they belong to the way of speaking */
  shortest?: number;
}

/** breath left before a word */
const DEFAULT_LEAD = 0.12;

/** last sound of a word */
const DEFAULT_TAIL = 0.2;

/** below this a pause sounds like a comma */
const DEFAULT_SHORTEST = 0.7;

/** levels in one second of a sound, enough to find the edge of a word */
export const LEVELS_PER_SECOND = 100;

/** share of a recording that is surely quiet, and share that is surely not loud */
const FLOOR_SHARE = 0.1;
const SPEECH_SHARE = 0.95;

/** how far above the room the voice begins, between the two levels */
const THRESHOLD_SHARE = 0.4;

/** sounds shorter than this are clicks or breaths, in seconds */
const SHORTEST_SOUND = 0.08;

/**
 * finds the level that tells speech from the sound of the room
 * @param levels loudness of the recording on an even scale, such as decibels
 * @returns level that only speech is above
 */
export function findThreshold(levels: ArrayLike<number>): number {
  const sorted = Array.from(levels).toSorted((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * FLOOR_SHARE)] ?? 0;
  const speech = sorted[Math.floor(sorted.length * SPEECH_SHARE)] ?? 0;

  return floor + (speech - floor) * THRESHOLD_SHARE;
}

/**
 * finds the quiet parts of a recording, however loud its room is
 * @param levels loudness of the recording on an even scale, such as decibels
 * @returns parts without speech
 */
export function findSilences(levels: ArrayLike<number>): Silence[] {
  const all = Array.from(levels);
  const threshold = findThreshold(levels);
  const sounds: Silence[] = [];

  for (const [index, level] of all.entries()) {
    const last = sounds.at(-1);

    if (level <= threshold) {
      continue;
    }

    if (last?.end === index) {
      last.end = index + 1;
    } else {
      sounds.push({ start: index, end: index + 1 });
    }
  }

  const words = sounds.filter(
    ({ start, end }) => end - start >= SHORTEST_SOUND * LEVELS_PER_SECOND,
  );
  const edges = [0, ...words.flatMap(({ start, end }) => [start, end])];

  return edges
    .map((start, index) => ({ start, end: edges[index + 1] ?? all.length }))
    .filter(({ start, end }, index) => index % 2 === 0 && end > start)
    .map(({ start, end }) => ({
      start: start / LEVELS_PER_SECOND,
      end: end / LEVELS_PER_SECOND,
    }));
}

/**
 * turns the quiet parts of a recording into ranges to cut
 * @param source recording
 * @param silences its quiet parts
 * @param context how to cut
 * @param context.rate frame rate of the film
 * @param context.options lengths that stay around speech
 * @returns ranges of source frames without speech
 */
export function findPauses(
  source: Pick<Source, 'frames'>,
  silences: Silence[],
  context: { rate: FrameRate; options?: PauseOptions },
): SourceRange[] {
  const { rate, options = {} } = context;
  const {
    lead = DEFAULT_LEAD,
    tail = DEFAULT_TAIL,
    shortest = DEFAULT_SHORTEST,
  } = options;
  const { frames = 0 } = source;

  return silences
    .filter(({ start, end }) => end - start >= shortest)
    .map(({ start, end }) => ({
      // nothing is said before the first word or after the last one
      in: start === 0 ? 0 : toFrames(start + tail, rate),
      out: toFrames(end, rate) >= frames ? frames : toFrames(end - lead, rate),
    }))
    .filter((range) => range.out > range.in);
}

/**
 * finds the part of a recording in which somebody speaks
 * @param source recording
 * @param levels its loudness, which may end a little before its picture
 * @param rate frame rate of the film
 * @returns range from the first word to the last one, all of it without words
 */
export function findSpeech(
  source: Pick<Source, 'frames'>,
  levels: ArrayLike<number>,
  rate: FrameRate,
): SourceRange {
  const { frames = 0 } = source;
  const silences = findSilences(levels);
  const [first] = silences;
  const last = silences.at(-1);
  const isOpen = first?.start === 0;
  const isClosed = last?.end === levels.length / LEVELS_PER_SECOND;
  const start = isOpen ? toFrames(first.end - DEFAULT_LEAD, rate) : 0;
  const end = isClosed ? toFrames(last.start + DEFAULT_TAIL, rate) : frames;
  const isSilent = isOpen && isClosed && first === last;

  return isSilent
    ? { in: 0, out: frames }
    : { in: Math.max(0, start), out: Math.min(end, frames) };
}

/**
 * takes out the pauses that the main lane still shows
 * @param film film to tighten
 * @param levels loudness of its sources, by fingerprint
 * @param options lengths that stay around speech
 * @returns one edit for each recording that has pauses
 */
export function cutPauses(
  film: Film,
  levels: Record<string, ArrayLike<number>>,
  options?: PauseOptions,
): Array<EditOf<'cutRanges'>> {
  return film.sources
    .map((source) => {
      const clips = film.clips.filter((clip) => clip.source === source.id);
      const silences = findSilences(levels[source.key] ?? []);
      const context = { rate: film.rate, options };

      return {
        type: 'cutRanges' as const,
        source: source.id,
        ranges: findPauses(source, silences, context).filter((range) =>
          clips.some((clip) => range.in < clip.out && range.out > clip.in),
        ),
      };
    })
    .filter(({ ranges }) => ranges.length > 0);
}
