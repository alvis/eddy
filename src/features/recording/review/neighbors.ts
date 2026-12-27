import { findLineSpan, layoutFilm, toFrames } from '#film';

import type { Film, PlacedClip, Span } from '#film';

/** part of the film that is heard before and after a line, in seconds */
const CONTEXT_SECONDS = 4;

/**
 * finds the clip that a new recording has to match
 * @param film film to look in
 * @param line line that is recorded, absent for a recording without one
 * @returns clip before it, or after it when it comes first
 */
export function findNeighbor(
  film: Film,
  line?: string,
): PlacedClip | undefined {
  const { clips } = layoutFilm(film);
  const { first, end } =
    line === undefined
      ? { first: clips.length, end: clips.length }
      : findLineSpan(film, line);

  return clips[first - 1] ?? clips[end];
}

/**
 * finds what is played before a recording starts
 * @param film film to look in
 * @param line line that is recorded
 * @returns last seconds before it, nothing when it is the first
 */
export function findLead(film: Film, line: string): Span | undefined {
  const { first } = findLineSpan(film, line);
  const { end } = layoutFilm(film).clips[first - 1] ?? { end: 0 };

  return end > 0
    ? { start: Math.max(0, end - toFrames(CONTEXT_SECONDS, film.rate)), end }
    : undefined;
}

/**
 * finds what is played to hear a recording in the film
 * @param film film with the recording in it
 * @param source source of the recording
 * @returns recording with the seconds around it
 */
export function findContext(film: Film, source: string): Span {
  const { clips, frames } = layoutFilm(film);
  const own = clips.filter(({ clip }) => clip.source === source);
  const around = toFrames(CONTEXT_SECONDS, film.rate);

  return {
    start: Math.max(0, own[0]!.start - around),
    end: Math.min(frames, own.at(-1)!.end + around),
  };
}
