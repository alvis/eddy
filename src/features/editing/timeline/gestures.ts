import { getAvailableFrames } from '#film';

import { getLayout } from '../stores/layouts';

import { anchorAt } from './anchor';

import type { Edit, Film } from '#film';

/** edge that is dragged */
export type Side = 'end' | 'start';

/** shortest thing that dragging leaves, in frames */
const MIN_FRAMES = 3;

/**
 * moves one edge of a clip
 * @param film film before the gesture
 * @param id clip to trim
 * @param drag what is dragged
 * @param drag.side edge that moves
 * @param drag.delta frames it moves to the right
 * @returns edits that trim it as far as its source allows
 */
export function dragClipEdge(
  film: Film,
  id: string,
  drag: { side: Side; delta: number },
): Edit[] {
  const { side, delta } = drag;
  const clip = film.clips.find((candidate) => candidate.id === id)!;
  const source = film.sources.find(
    (candidate) => candidate.id === clip.source,
  )!;
  const range =
    side === 'start'
      ? { in: limit(clip.in + delta, 0, clip.out - MIN_FRAMES), out: clip.out }
      : {
          in: clip.in,
          out: limit(
            clip.out + delta,
            clip.in + MIN_FRAMES,
            getAvailableFrames(source),
          ),
        };

  return [{ type: 'trimClip', clip: id, range }];
}

/**
 * moves a clip to the place its middle is dragged to
 * @param film film before the gesture
 * @param id clip to move
 * @param delta frames it moves to the right
 * @returns edits that change the order, none when it stays the same
 */
export function dragClip(film: Film, id: string, delta: number): Edit[] {
  const { clips } = getLayout(film);
  const from = clips.findIndex(({ clip }) => clip.id === id);
  const moved = clips[from]!;
  // the edge in front decides, so a short clip can pass a long one
  const edge = (delta > 0 ? moved.end : moved.start) + delta;
  const index = clips.filter(
    (placed) => placed !== moved && (placed.start + placed.end) / 2 < edge,
  ).length;

  return index === from ? [] : [{ type: 'moveClip', clip: id, index }];
}

/**
 * moves a screen or sound, also to another layer
 * @param film film before the gesture
 * @param id piece to move
 * @param target where it goes
 * @param target.start film position it begins at
 * @param target.track layer it lies on
 * @returns edits that move it
 */
export function dragPiece(
  film: Film,
  id: string,
  target: { start: number; track: string },
): Edit[] {
  const { start, track } = target;

  return [
    {
      type: 'changePiece',
      piece: id,
      change: { ...anchorAt(film, Math.max(0, start)), track },
    },
  ];
}

/**
 * moves one edge of a screen or sound
 * @param film film before the gesture
 * @param id piece to trim
 * @param drag what is dragged
 * @param drag.side edge that moves
 * @param drag.delta frames it moves to the right
 * @returns edits that trim it as far as its source allows
 */
export function dragPieceEdge(
  film: Film,
  id: string,
  drag: { side: Side; delta: number },
): Edit[] {
  const { side, delta } = drag;
  const { pieces } = getLayout(film);
  const { piece, source, start, end } = pieces.find(
    ({ piece }) => piece.id === id,
  )!;
  const length = end - start;

  if (side === 'end') {
    const available = getAvailableFrames(source) - piece.in;

    return [
      {
        type: 'changePiece',
        piece: id,
        change: { length: limit(length + delta, MIN_FRAMES, available) },
      },
    ];
  }

  const earliest = -Math.min(start, source.frames ? piece.in : start);
  const shift = limit(delta, earliest, length - MIN_FRAMES);

  return [
    {
      type: 'changePiece',
      piece: id,
      change: {
        ...anchorAt(film, start + shift),
        in: source.frames ? piece.in + shift : piece.in,
        length: length - shift,
      },
    },
  ];
}

/**
 * moves a zoom, which stays inside the film
 * @param film film before the gesture
 * @param id zoom to move
 * @param start film position it begins at
 * @returns edits that move it
 */
export function dragZoom(film: Film, id: string, start: number): Edit[] {
  return [
    {
      type: 'changeZoom',
      zoom: id,
      change: { ...anchorAt(film, Math.max(0, start)) },
    },
  ];
}

/**
 * moves one edge of a zoom inside its clip
 * @param film film before the gesture
 * @param id zoom to change
 * @param drag what is dragged
 * @param drag.side edge that moves
 * @param drag.delta frames it moves to the right
 * @returns edits that change its length
 */
export function dragZoomEdge(
  film: Film,
  id: string,
  drag: { side: Side; delta: number },
): Edit[] {
  const { side, delta } = drag;
  const { zooms, clips } = getLayout(film);
  const { zoom, start, end } = zooms.find((placed) => placed.zoom.id === id)!;
  const home = clips.find(({ clip }) => clip.id === zoom.clip)!;
  const length = end - start;

  if (side === 'end') {
    const longest = home.end - start;

    return [
      {
        type: 'changeZoom',
        zoom: id,
        change: { length: limit(length + delta, MIN_FRAMES, longest) },
      },
    ];
  }

  const shift = limit(delta, home.start - start, length - MIN_FRAMES);

  return [
    {
      type: 'changeZoom',
      zoom: id,
      change: { at: zoom.at + shift, length: length - shift },
    },
  ];
}

/**
 * lets a position stick to something close
 * @param frame position that is dragged
 * @param targets positions it may stick to
 * @param reach distance in frames that still sticks
 * @returns closest target, or the position itself
 */
export function snap(frame: number, targets: number[], reach: number): number {
  const [closest] = targets
    .filter((target) => Math.abs(target - frame) <= reach)
    .toSorted((a, b) => Math.abs(a - frame) - Math.abs(b - frame));

  return closest ?? frame;
}

/**
 * keeps a number between two others
 * @param value number to limit
 * @param min smallest result, which wins when both limits cross
 * @param max largest result
 * @returns number inside the limits
 */
function limit(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}
