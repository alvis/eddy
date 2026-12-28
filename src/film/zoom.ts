import { clamp, smoothstep } from './ease';
import { toFrames } from './time';

import type { FrameRate, Zoom } from './types';

/** part of the picture that is visible, as shares of its size */
export interface View {
  scale: number;
  left: number;
  top: number;
}

/** time to move in and out, in seconds */
const RAMP_SECONDS = 0.5;

/** share of a short zoom each move may take, so it still holds in between */
const MAX_RAMP_SHARE = 0.33;

/**
 * works out how many frames a zoom takes to move in, and to move out
 * @param length length of the zoom in frames
 * @param rate frame rate of the film
 * @returns length of one move in frames
 */
export function getRampFrames(length: number, rate: FrameRate): number {
  return Math.max(
    1,
    Math.min(toFrames(RAMP_SECONDS, rate), Math.floor(length * MAX_RAMP_SHARE)),
  );
}

/**
 * works out what a zoom shows at one moment
 * @param zoom zoom to follow
 * @param elapsed frames since the zoom began
 * @param rate frame rate of the film
 * @returns visible part of the picture
 */
export function viewZoom(
  zoom: Pick<Zoom, 'length' | 'scale' | 'x' | 'y'>,
  elapsed: number,
  rate: FrameRate,
): View {
  const ramp = getRampFrames(zoom.length, rate);
  const eased = smoothstep(0, ramp, Math.min(elapsed, zoom.length - elapsed));
  const scale = 1 + (zoom.scale - 1) * eased;
  const visible = 1 / scale;

  return {
    scale,
    left: Math.min(clamp(zoom.x - visible / 2), 1 - visible),
    top: Math.min(clamp(zoom.y - visible / 2), 1 - visible),
  };
}
