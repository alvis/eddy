import { describe, expect, it } from 'vitest';

import {
  applyEdit,
  applyEdits,
  arrange,
  createFilm,
  findClipAt,
  layoutFilm,
  viewFilm,
} from '#film';

import { film } from './fixtures';

const joined = applyEdit(film, {
  type: 'setJoin',
  clip: 'clip-2',
  join: { kind: 'dissolve', frames: 11 },
});

const layered = applyEdits(joined, [
  { type: 'addTrack', track: { kind: 'screen', name: 'Phone' } },
  {
    type: 'addPiece',
    piece: {
      track: 'screen-2',
      source: 'source-2',
      clip: 'clip-1',
      at: 150,
      length: 500,
      in: 590,
    },
  },
  {
    type: 'addPiece',
    piece: {
      track: 'screen-1',
      source: 'source-2',
      clip: 'clip-1',
      at: 150,
      length: 20,
      in: 0,
    },
  },
  {
    type: 'addZoom',
    zoom: { clip: 'clip-2', at: 380, length: 60, scale: 2, x: 1, y: 0 },
  },
]);

describe('fn:layoutFilm', () => {
  it('should play clips one after the other and center a transition on the cut', () => {
    const { frames, clips } = layoutFilm(joined);

    expect(frames).toBe(200);
    expect(clips.map(({ start, end, join }) => ({ start, end, join }))).toEqual(
      [
        { start: 0, end: 100 },
        {
          start: 100,
          end: 200,
          join: { kind: 'dissolve', start: 95, end: 106 },
        },
      ],
    );
  });

  it('should shorten a transition that is longer than a clip', () => {
    const short = applyEdits(film, [
      { type: 'trimClip', clip: 'clip-1', range: { in: 100, out: 108 } },
      {
        type: 'setJoin',
        clip: 'clip-2',
        join: { kind: 'push', frames: 30 },
      },
    ]);

    expect(layoutFilm(short).clips[1]?.join).toEqual({
      kind: 'push',
      start: 4,
      end: 12,
    });
  });

  it('should end pieces with the film and zooms with their clip', () => {
    const { pieces, zooms } = layoutFilm(layered);

    expect(pieces.map(({ start, end }) => [start, end])).toEqual([
      [50, 200],
      [50, 70],
    ]);
    expect(zooms.map(({ start, end }) => [start, end])).toEqual([[180, 200]]);
  });

  it('should begin at the edge when the moment of a piece is trimmed away', () => {
    const trim = (range: { in: number; out: number }): number[] => {
      const trimmed = applyEdit(layered, {
        type: 'trimClip',
        clip: 'clip-1',
        range,
      });

      return layoutFilm(trimmed).pieces.map(({ start }) => start);
    };

    expect(trim({ in: 180, out: 200 })).toEqual([0, 0]);
    expect(trim({ in: 100, out: 120 })).toEqual([20, 20]);
  });

  it('should leave out a piece that would begin after the film', () => {
    const last = applyEdits(film, [
      {
        type: 'addPiece',
        piece: {
          track: 'screen-1',
          source: 'source-2',
          clip: 'clip-2',
          at: 390,
          length: 20,
          in: 0,
        },
      },
      { type: 'trimClip', clip: 'clip-2', range: { in: 300, out: 350 } },
    ]);

    expect(layoutFilm(last).pieces).toEqual([]);
  });

  it('should lay out a film without footage', () => {
    expect(layoutFilm(createFilm('Empty'))).toEqual({
      frames: 0,
      clips: [],
      pieces: [],
      zooms: [],
    });
  });
});

describe('fn:findClipAt', () => {
  it('should find the clip under the playhead, and the last one at the end', () => {
    const layout = layoutFilm(film);

    expect(
      [99, 100, 200].map((frame) => findClipAt(layout, frame)?.clip.id),
    ).toEqual(['clip-1', 'clip-2', 'clip-2']);
    expect(findClipAt(layoutFilm(createFilm('Empty')), 0)).toBeUndefined();
  });
});

describe('fn:viewFilm', () => {
  const layout = layoutFilm(layered);

  it('should show the arriving clip before the cut and the leaving one after it', () => {
    const before = viewFilm(layered, layout, 97);
    const after = viewFilm(layered, layout, 101);

    expect(before.shot).toMatchObject({ sourceFrame: 197 });
    expect(before.passage).toMatchObject({
      kind: 'dissolve',
      progress: 2 / 11,
      isArriving: true,
      other: { sourceFrame: 297 },
    });
    expect(after.shot).toMatchObject({ sourceFrame: 301 });
    expect(after.passage).toMatchObject({
      progress: 6 / 11,
      isArriving: false,
      other: { sourceFrame: 201 },
    });
  });

  it('should list screens from bottom to top and hold their last frame', () => {
    const { screens } = viewFilm(layered, layout, 65);

    expect(
      screens.map(({ placed, sourceFrame }) => [
        placed.piece.track,
        sourceFrame,
      ]),
    ).toEqual([
      ['screen-1', 15],
      ['screen-2', 599],
    ]);
  });

  it('should move toward the center of a zoom and stay inside the picture', () => {
    expect(viewFilm(layered, layout, 180).shot?.view).toEqual({
      scale: 1,
      left: 0,
      top: 0,
    });
    expect(viewFilm(layered, layout, 190).shot?.view).toEqual({
      scale: 2,
      left: 0.5,
      top: 0,
    });
    expect(viewFilm(layered, layout, 120).shot?.view).toBeUndefined();
  });

  it('should leave out hidden layers', () => {
    const hidden = applyEdits(
      layered,
      ['face', 'screen-1', 'screen-2'].map((track) => ({
        type: 'changeTrack',
        track,
        change: { isHidden: true },
      })),
    );
    const flat = applyEdit(layered, {
      type: 'changeTrack',
      track: 'zoom',
      change: { isHidden: true },
    });

    expect(viewFilm(hidden, layout, 60)).toEqual({ screens: [] });
    expect(viewFilm(flat, layout, 190).shot?.view).toBeUndefined();
  });

  it('should show nothing after the end', () => {
    expect(viewFilm(layered, layout, 200)).toEqual({ screens: [] });
  });

  it('should repeat a still picture without end', () => {
    const still = applyEdits(film, [
      {
        type: 'addSource',
        source: {
          key: 'logo',
          name: 'logo.png',
          path: '/footage/logo.png',
          kind: 'image',
          size: { width: 800, height: 600 },
          hasSound: false,
        },
      },
      {
        type: 'addPiece',
        piece: {
          track: 'screen-1',
          source: 'source-4',
          clip: 'clip-1',
          at: 100,
          length: 200,
          in: 0,
        },
      },
    ]);

    expect(
      viewFilm(still, layoutFilm(still), 150).screens[0]?.sourceFrame,
    ).toBe(150);
  });
});

describe('fn:arrange', () => {
  it('should give the face the space the screen leaves', () => {
    const size = { width: 1920, height: 1080 };

    expect(arrange('full', size)).toEqual({
      screen: { x: 0, y: 0, width: 1920, height: 1080 },
    });
    expect(arrange('left', size)).toEqual({
      screen: { x: 0, y: 0, width: 960, height: 1080 },
      face: { x: 960, y: 0, width: 960, height: 1080 },
    });
    expect(arrange('right', size).screen.x).toBe(960);
    expect(arrange('bubble', size).face).toEqual({
      x: 1478,
      y: 638,
      width: 388,
      height: 388,
      isRound: true,
    });
    expect(arrange('corner', size)).toEqual({
      screen: { x: 44, y: 44, width: 652, height: 368 },
    });
  });
});
