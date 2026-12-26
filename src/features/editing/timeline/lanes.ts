import type { Track } from '#film';

/** height of each kind of layer in pixels */
export const LANE_HEIGHTS: Record<Track['kind'], number> = {
  screen: 24,
  zoom: 20,
  face: 46,
  voice: 32,
  effect: 22,
  room: 22,
  music: 24,
};

/** color of each kind of layer */
export const LANE_COLORS: Record<Track['kind'], string> = {
  screen: 'var(--color-layer-screen)',
  zoom: 'var(--color-layer-zoom)',
  face: 'var(--color-layer-face)',
  voice: 'var(--color-layer-voice)',
  effect: 'var(--color-layer-effect)',
  room: 'var(--color-layer-room)',
  music: 'var(--color-layer-music)',
};

/** width of the names beside the layers, in pixels */
export const HEADER_WIDTH = 148;

/**
 * finds the layer that lies under the pointer
 * @param clientY position of the pointer in the window
 * @returns id of the layer, or nothing between and beside them
 */
export function findTrackAt(clientY: number): string | undefined {
  const lanes = [...document.querySelectorAll<HTMLElement>('[data-track]')];

  return lanes.find((lane) => {
    const { top, bottom } = lane.getBoundingClientRect();

    return clientY >= top && clientY < bottom;
  })?.dataset.track;
}
