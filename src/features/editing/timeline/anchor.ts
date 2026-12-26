import { findClipAt } from '#film';

import { getLayout } from '../stores/layouts';

import type { Film } from '#film';

/** moment of a clip that something is tied to */
export interface Anchor {
  clip: string;
  /** source frame */
  at: number;
}

/**
 * ties a film position to the clip that is shown there
 * @param film film to look at
 * @param frame film position
 * @returns clip and source frame, or nothing while the main lane is empty
 */
export function anchorAt(film: Film, frame: number): Anchor | undefined {
  const placed = findClipAt(getLayout(film), frame);

  if (!placed) {
    return undefined;
  }

  const inside = Math.max(placed.start, Math.min(frame, placed.end - 1));

  return {
    clip: placed.clip.id,
    at: placed.clip.in + inside - placed.start,
  };
}
