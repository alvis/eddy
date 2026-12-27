import { measureLight } from './light';
import { findNeighbor } from './neighbors';
import { describeTake } from './remarks';

import type { Film, Line } from '#film';
import type { SavedTake } from '#session';

/**
 * compares a recording with the clip it will stand beside
 * @param film film it belongs to
 * @param saved recording
 * @param context what is known about it
 * @param context.line line that was said, absent when somebody spoke freely
 * @param context.levels loudness of each source, by fingerprint
 * @returns sentences about it
 */
export async function reviewTake(
  film: Film,
  saved: SavedTake,
  context: { line?: Line; levels: Record<string, Uint8Array> },
): Promise<string[]> {
  const { line, levels } = context;
  const { rate } = film;
  const neighbor = findNeighbor(film, line?.id);
  const source = film.sources.find(({ id }) => id === saved.source)!;
  const [light, usual] = await Promise.all([
    measureLight(source, saved.in, rate),
    neighbor && measureLight(neighbor.source, neighbor.clip.out - 1, rate),
  ]);

  return describeTake(
    { ...saved, light, levels: levels[source.key] },
    {
      rate,
      text: line?.text,
      neighbor: neighbor && {
        ...neighbor.clip,
        light: usual,
        levels: levels[neighbor.source.key],
      },
    },
  );
}
