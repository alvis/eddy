import { smoothstep } from '#film';

import type { Join } from '#film';

/** how one picture looks while a transition runs */
export interface Look {
  opacity?: number;
  /** how far the picture is moved to the right, as a share of its width */
  shift?: number;
  scale?: number;
  /** share of the picture that is visible from the left */
  reveal?: number;
  /** strength of the blur, from 0 to 1 */
  blur?: number;
}

/** looks of the two pictures of a transition */
export interface Crossing {
  leaving: Look;
  /** lies above the leaving picture */
  arriving: Look;
  /** color behind both pictures */
  color?: string;
}

/** middle of a transition */
const HALF = 0.5;

/** largest scale of a picture that flies past */
const MAX_SCALE = 50;

/** where the leaving picture is gone, and where the arriving one is complete */
const DIP_LEAVING = 0.8;
const DIP_ARRIVING = 0.2;

/**
 * works out both pictures of a transition, the same way the export draws them
 * @param kind transition that runs
 * @param progress how far it is, from 0 to 1
 * @returns looks of the leaving and the arriving picture
 */
export function crossPictures(kind: Join['kind'], progress: number): Crossing {
  const rest = 1 - progress;

  const crossings: Record<Join['kind'], () => Crossing> = {
    dissolve: () => ({ leaving: {}, arriving: { opacity: progress } }),
    push: () => ({ leaving: { shift: -progress }, arriving: { shift: rest } }),
    wipe: () => ({ leaving: {}, arriving: { reveal: progress } }),
    zoom: () => ({
      leaving: { scale: Math.min(1 / smoothstep(HALF, 1, rest), MAX_SCALE) },
      arriving: { opacity: 1 - smoothstep(0, HALF, rest) },
    }),
    blur: () => {
      const blur = 1 - Math.abs(progress - HALF) / HALF;

      return { leaving: { blur }, arriving: { blur, opacity: progress } };
    },
    black: () => dipToColor('#000', rest),
    white: () => dipToColor('#fff', rest),
  };

  return crossings[kind]();
}

/**
 * lets a picture disappear in a color before the next one comes out of it
 * @param color color in between
 * @param rest share of the transition that is left
 * @returns looks of the leaving and the arriving picture
 */
function dipToColor(color: string, rest: number): Crossing {
  const leaving = rest * smoothstep(DIP_LEAVING, 1, rest);
  const arriving = (1 - rest) * (1 - smoothstep(DIP_ARRIVING, 1, rest));

  return {
    // the arriving picture covers the leaving one, which has to make up for it
    leaving: { opacity: arriving === 1 ? 0 : leaving / (1 - arriving) },
    arriving: { opacity: arriving },
    color,
  };
}
