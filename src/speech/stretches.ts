import { findSilences, LEVELS_PER_SECOND } from '#film';

/** part of a recording, counted in its levels */
export interface LevelSpan {
  start: number;
  /** first level after it */
  end: number;
}

/** pause that separates two sentences, in seconds */
const SEPARATING_PAUSE = 0.45;

/** longest part in seconds, short enough that a mistake stays in one place */
const LONGEST_STRETCH = 14;

/** sentences are put together until they have this length, as single words are hard to understand */
const WANTED_STRETCH = 8;

/** quiet left around speech, so no soft sound is lost */
const MARGIN = 0.15;

/** share of a long part at each end in which it is not divided */
const EDGE_SHARE = 0.25;

/**
 * divides a recording into parts that are understood one by one
 *
 * The text of a part is known to be said inside of it, which keeps the time of
 * every word right even when a recording is hours long.
 * @param levels loudness of the recording on an even scale
 * @returns parts with speech, in order and without overlap
 */
export function findStretches(levels: ArrayLike<number>): LevelSpan[] {
  const silences = findSilences(levels)
    .map(({ start, end }) => ({ start: toLevel(start), end: toLevel(end) }))
    .filter(
      ({ start, end }) =>
        end - start >= toLevel(SEPARATING_PAUSE) ||
        start === 0 ||
        end === levels.length,
    );
  const starts = [
    ...(silences.at(0)?.start === 0 ? [] : [0]),
    ...silences.map(({ end }) => end),
  ];
  const parts = starts
    .map((start) => ({
      start,
      end:
        silences.find((silence) => silence.start >= start)?.start ??
        levels.length,
    }))
    .filter(({ start, end }) => end > start)
    .flatMap((part) => divide(levels, part));

  return joinShort(parts).map((part, index, all) => ({
    start: Math.max(
      part.start - toLevel(MARGIN),
      Math.ceil(((all[index - 1]?.end ?? 0) + part.start) / 2),
      0,
    ),
    end: Math.min(
      part.end + toLevel(MARGIN),
      Math.ceil((part.end + (all[index + 1]?.start ?? levels.length)) / 2),
    ),
  }));
}

/**
 * cuts a part that is too long at its quietest moments
 * @param levels loudness of the recording
 * @param part part to cut
 * @returns parts of a good length
 */
function divide(levels: ArrayLike<number>, part: LevelSpan): LevelSpan[] {
  const length = part.end - part.start;

  if (length <= toLevel(LONGEST_STRETCH)) {
    return [part];
  }

  const edge = Math.floor(length * EDGE_SHARE);
  const at = findQuietest(levels, {
    start: part.start + edge,
    end: part.end - edge,
  });

  return [
    ...divide(levels, { start: part.start, end: at }),
    ...divide(levels, { start: at, end: part.end }),
  ];
}

/**
 * finds the quietest moment
 * @param levels loudness of the recording
 * @param span where to look, at least one level
 * @returns middle of the first part that is as quiet as the quietest level
 */
export function findQuietest(
  levels: ArrayLike<number>,
  span: LevelSpan,
): number {
  let quietest = span.start;
  let last = span.start;

  for (let index = span.start; index < span.end; index++) {
    if (levels[index]! < levels[quietest]!) {
      quietest = index;
      last = index;
    } else if (levels[index] === levels[quietest] && last === index - 1) {
      last = index;
    }
  }

  return Math.ceil((quietest + last) / 2);
}

/**
 * puts short neighbors together
 * @param parts parts in order
 * @returns fewer parts, none longer than wanted unless it was before
 */
function joinShort(parts: LevelSpan[]): LevelSpan[] {
  const joined: LevelSpan[] = [];

  for (const { start, end } of parts) {
    const last = joined.at(-1);

    if (last && end - last.start <= toLevel(WANTED_STRETCH)) {
      last.end = end;
    } else {
      joined.push({ start, end });
    }
  }

  return joined;
}

/**
 * converts a time to a position in the levels
 * @param time time in seconds
 * @returns number of the level
 */
function toLevel(time: number): number {
  return Math.round(time * LEVELS_PER_SECOND);
}
