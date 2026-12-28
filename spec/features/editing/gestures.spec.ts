import { describe, expect, it } from 'vitest';

import { applyEdits, createFilm } from '#film';

import { anchorAt } from '../../../src/features/editing/timeline/anchor';
import {
  dragClip,
  dragClipEdge,
  dragPiece,
  dragPieceEdge,
  dragZoom,
  dragZoomEdge,
  snap,
} from '../../../src/features/editing/timeline/gestures';

import { film } from '../../film/fixtures';

const base = applyEdits(film, [
  { type: 'addClips', clips: [{ source: 'source-2', in: 0, out: 30 }] },
  {
    type: 'addPiece',
    piece: {
      track: 'screen-1',
      source: 'source-2',
      clip: 'clip-1',
      at: 150,
      in: 20,
      length: 60,
    },
  },
  {
    type: 'addZoom',
    zoom: { clip: 'clip-2', at: 320, length: 40, scale: 1.5, x: 0.5, y: 0.5 },
  },
]);

describe('fn:anchorAt', () => {
  it('should tie a position to the clip that is shown', () => {
    expect(anchorAt(film, 120)).toEqual({ clip: 'clip-2', at: 320 });
    expect(anchorAt(film, 999)).toEqual({ clip: 'clip-2', at: 399 });
  });

  it('should find nothing in an empty film', () => {
    expect(anchorAt(createFilm('Empty'), 0)).toBeUndefined();
  });
});

describe('fn:dragClipEdge', () => {
  it('should trim as far as the source and the clip allow', () => {
    const trim = (side: 'end' | 'start', delta: number): unknown =>
      dragClipEdge(base, 'clip-1', { side, delta })[0];

    expect(trim('start', 10)).toMatchObject({ range: { in: 110, out: 200 } });
    expect(trim('start', -500)).toMatchObject({ range: { in: 0, out: 200 } });
    expect(trim('start', 500)).toMatchObject({ range: { in: 197, out: 200 } });
    expect(trim('end', 5000)).toMatchObject({ range: { in: 100, out: 900 } });
    expect(trim('end', -500)).toMatchObject({ range: { in: 100, out: 103 } });
  });
});

describe('fn:dragClip', () => {
  it('should change the order once an edge passes the middle of another clip', () => {
    expect(dragClip(base, 'clip-1', 40)).toEqual([]);
    expect(dragClip(base, 'clip-1', 60)).toEqual([
      { type: 'moveClip', clip: 'clip-1', index: 1 },
    ]);
    expect(dragClip(base, 'clip-3', -60)).toEqual([
      { type: 'moveClip', clip: 'clip-3', index: 1 },
    ]);
    expect(dragClip(base, 'clip-3', -999)).toEqual([
      { type: 'moveClip', clip: 'clip-3', index: 0 },
    ]);
  });
});

describe('fn:dragPiece', () => {
  it('should tie the piece to its new moment and layer', () => {
    expect(
      dragPiece(base, 'piece-1', { start: 130, track: 'screen-2' }),
    ).toEqual([
      {
        type: 'changePiece',
        piece: 'piece-1',
        change: { clip: 'clip-2', at: 330, track: 'screen-2' },
      },
    ]);
    expect(
      dragPiece(base, 'piece-1', { start: -30, track: 'screen-1' }),
    ).toMatchObject([{ change: { clip: 'clip-1', at: 100 } }]);
  });
});

describe('fn:dragPieceEdge', () => {
  const drag = (side: 'end' | 'start', delta: number): unknown =>
    dragPieceEdge(base, 'piece-1', { side, delta })[0];

  it('should move the end inside the source', () => {
    expect(drag('end', 20)).toMatchObject({ change: { length: 80 } });
    expect(drag('end', 9999)).toMatchObject({ change: { length: 580 } });
    expect(drag('end', -9999)).toMatchObject({ change: { length: 3 } });
  });

  it('should move the start together with the source', () => {
    expect(drag('start', 10)).toMatchObject({
      change: { clip: 'clip-1', at: 160, in: 30, length: 50 },
    });
    expect(drag('start', -40)).toMatchObject({
      change: { clip: 'clip-1', at: 130, in: 0, length: 80 },
    });
  });

  it('should let a still picture begin as early as the film', () => {
    const still = applyEdits(base, [
      {
        type: 'addSource',
        source: {
          key: 'still',
          name: 'still.png',
          path: '/still.png',
          kind: 'image',
          hasSound: false,
        },
      },
      {
        type: 'changePiece',
        piece: 'piece-1',
        change: { source: 'source-4', in: 0 },
      },
    ]);

    expect(
      dragPieceEdge(still, 'piece-1', { side: 'start', delta: -999 }),
    ).toMatchObject([{ change: { at: 100, in: 0, length: 110 } }]);
  });
});

describe('fn:dragZoom', () => {
  it('should tie the zoom to its new moment', () => {
    expect(dragZoom(base, 'zoom-1', 20)).toEqual([
      {
        type: 'changeZoom',
        zoom: 'zoom-1',
        change: { clip: 'clip-1', at: 120 },
      },
    ]);
  });
});

describe('fn:dragZoomEdge', () => {
  it('should stay inside its clip', () => {
    const drag = (side: 'end' | 'start', delta: number): unknown =>
      dragZoomEdge(base, 'zoom-1', { side, delta })[0];

    expect(drag('end', 500)).toMatchObject({ change: { length: 80 } });
    expect(drag('start', -500)).toMatchObject({
      change: { at: 300, length: 60 },
    });
    expect(drag('start', 10)).toMatchObject({
      change: { at: 330, length: 30 },
    });
  });
});

describe('fn:snap', () => {
  it('should stick to the closest target within reach', () => {
    expect(snap(98, [0, 100, 95], 5)).toBe(100);
    expect(snap(50, [0, 100], 5)).toBe(50);
  });
});
