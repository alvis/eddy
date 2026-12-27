import { describe, expect, it } from 'vitest';

import { applyEdit, applyEdits } from '#film';

import { film } from './fixtures';

import type { Edit, Film, NewPiece } from '#film';

const screen = {
  track: 'screen-1',
  source: 'source-2',
  clip: 'clip-1',
  at: 150,
  length: 80,
  in: 10,
} satisfies NewPiece;

const song = {
  track: 'music-1',
  source: 'source-3',
  clip: 'clip-1',
  at: 100,
  length: 200,
  in: 0,
} satisfies NewPiece;

const zoom = {
  clip: 'clip-1',
  at: 160,
  length: 30,
  scale: 1.5,
  x: 0.5,
  y: 0.4,
};

const layered = applyEdits(film, [
  { type: 'addPiece', piece: screen },
  { type: 'addPiece', piece: song },
  { type: 'addZoom', zoom },
]);

const getRanges = ({ clips }: Film): Array<[string, number, number]> =>
  clips.map((clip) => [clip.id, clip.in, clip.out]);

describe('fn:applyEdit', () => {
  it('should add clips at a position without reusing an id', () => {
    const result = applyEdit(film, {
      type: 'addClips',
      clips: [{ source: 'source-1', in: 0, out: 50 }],
      index: 1,
    });

    expect(getRanges(result)).toEqual([
      ['clip-1', 100, 200],
      ['clip-3', 0, 50],
      ['clip-2', 300, 400],
    ]);
  });

  it('should trim one clip only', () => {
    const result = applyEdit(film, {
      type: 'trimClip',
      clip: 'clip-1',
      range: { in: 120, out: 190 },
    });

    expect(getRanges(result)).toEqual([
      ['clip-1', 120, 190],
      ['clip-2', 300, 400],
    ]);
  });

  it('should keep pieces and zooms at their moment when a clip is split', () => {
    const result = applyEdit(layered, {
      type: 'splitClip',
      clip: 'clip-1',
      at: 140,
    });

    expect(getRanges(result)).toEqual([
      ['clip-1', 100, 140],
      ['clip-3', 140, 200],
      ['clip-2', 300, 400],
    ]);
    expect(result.pieces.map(({ clip, at }) => [clip, at])).toEqual([
      ['clip-3', 150],
      ['clip-1', 100],
    ]);
    expect(result.zooms).toEqual([{ ...zoom, id: 'zoom-1', clip: 'clip-3' }]);
  });

  it.each([100, 200])(
    'should change nothing when a clip is split at its edge %i',
    (at) => {
      expect(applyEdit(film, { type: 'splitClip', clip: 'clip-1', at })).toBe(
        film,
      );
    },
  );

  it('should move a clip and drop the transition of the new first clip', () => {
    const joined = applyEdit(film, {
      type: 'setJoin',
      clip: 'clip-2',
      join: { kind: 'dissolve', frames: 12 },
    });

    const result = applyEdit(joined, {
      type: 'moveClip',
      clip: 'clip-2',
      index: 0,
    });

    expect(joined.clips[1]?.join).toEqual({ kind: 'dissolve', frames: 12 });
    expect(result.clips).toEqual([
      { id: 'clip-2', source: 'source-1', in: 300, out: 400 },
      { id: 'clip-1', source: 'source-1', in: 100, out: 200 },
    ]);
  });

  it('should not put a transition before the first clip', () => {
    const result = applyEdit(film, {
      type: 'setJoin',
      clip: 'clip-1',
      join: { kind: 'push', frames: 10 },
    });

    expect(result.clips[0]?.join).toBeUndefined();
  });

  it('should carry what lasts beyond a removed clip to the next one', () => {
    const result = applyEdit(layered, { type: 'removeClip', clip: 'clip-1' });

    expect(getRanges(result)).toEqual([['clip-2', 300, 400]]);
    // the screen skips its lost part, the song starts from its beginning
    expect(result.pieces).toEqual([
      { ...screen, id: 'piece-1', clip: 'clip-2', at: 300, length: 30, in: 60 },
      { ...song, id: 'piece-2', clip: 'clip-2', at: 300, length: 100, in: 0 },
    ]);
    expect(result.zooms).toEqual([]);
  });

  it('should remove a piece that ends with its clip', () => {
    const short = applyEdit(film, {
      type: 'addPiece',
      piece: { ...screen, length: 50 },
    });

    expect(
      applyEdit(short, { type: 'removeClip', clip: 'clip-1' }).pieces,
    ).toEqual([]);
  });

  it('should remove a piece when no clip follows', () => {
    const last = applyEdit(film, {
      type: 'addPiece',
      piece: { ...song, clip: 'clip-2', at: 300 },
    });

    expect(
      applyEdit(last, { type: 'removeClip', clip: 'clip-2' }).pieces,
    ).toEqual([]);
  });

  it('should cut ranges out of every clip of a source', () => {
    const result = applyEdit(layered, {
      type: 'cutRanges',
      source: 'source-1',
      ranges: [
        { in: 350, out: 398 },
        { in: 0, out: 110 },
        { in: 130, out: 155 },
        { in: 140, out: 150 },
      ],
    });

    // the two frames left at the end of the second clip are too short to see
    expect(getRanges(result)).toEqual([
      ['clip-1', 110, 130],
      ['clip-3', 155, 200],
      ['clip-2', 300, 350],
    ]);
    expect(result.pieces.map(({ clip, at }) => [clip, at])).toEqual([
      ['clip-3', 150],
      ['clip-1', 100],
    ]);
  });

  it('should keep a piece on the last part when its moment is cut', () => {
    const late = applyEdit(film, {
      type: 'addPiece',
      piece: { ...screen, at: 195 },
    });

    const result = applyEdit(late, {
      type: 'cutRanges',
      source: 'source-1',
      ranges: [{ in: 180, out: 200 }],
    });

    expect(result.pieces[0]).toMatchObject({ clip: 'clip-1', at: 195 });
  });

  it('should cut ranges out of one clip only', () => {
    const twice = applyEdit(film, {
      type: 'addClips',
      clips: [{ source: 'source-1', in: 100, out: 200 }],
    });
    const result = applyEdit(twice, {
      type: 'cutRanges',
      source: 'source-1',
      clip: 'clip-3',
      ranges: [{ in: 100, out: 150 }],
    });

    expect(getRanges(result)).toEqual([
      ['clip-1', 100, 200],
      ['clip-2', 300, 400],
      ['clip-3', 150, 200],
    ]);
  });

  it.each([
    {
      place: 'at the end of a clip',
      clip: 'clip-1',
      range: { in: 150, out: 230 },
      expected: '100-230 300-400',
    },
    {
      place: 'at the start of a clip',
      clip: 'clip-2',
      range: { in: 260, out: 310 },
      expected: '100-200 260-400',
    },
    {
      place: 'after a clip',
      clip: 'clip-1',
      range: { in: 220, out: 240 },
      expected: '100-200 220-240 300-400',
    },
    {
      place: 'before a clip',
      clip: 'clip-1',
      range: { in: 20, out: 40 },
      expected: '20-40 100-200 300-400',
    },
    {
      place: 'that closes a gap',
      clip: 'clip-2',
      range: { in: 200, out: 300 },
      expected: '100-400',
    },
    {
      place: 'that is shown already',
      clip: 'clip-1',
      range: { in: 120, out: 140 },
      expected: '100-200 300-400',
    },
    {
      place: 'beside a clip that is gone',
      clip: 'clip-9',
      range: { in: 0, out: 9 },
      expected: '100-200 300-400',
    },
  ])('should bring a part back $place', ({ clip, range, expected }) => {
    const { clips } = applyEdit(film, { type: 'restoreRange', clip, range });

    expect(
      clips.map((item) => `${item.in}-${item.out}`).join(' '),
    ).toBe(expected);
  });

  it('should keep what lies on a clip that becomes part of another', () => {
    const result = applyEdits(layered, [
      { type: 'addPiece', piece: { ...screen, clip: 'clip-2', at: 340 } },
      {
        type: 'restoreRange',
        clip: 'clip-1',
        range: { in: 200, out: 300 },
      },
    ]);

    expect(result.pieces.map(({ clip, at }) => [clip, at])).toEqual([
      ...layered.pieces.map(({ at }) => ['clip-1', at]),
      ['clip-1', 340],
    ]);
  });

  it('should leave clips of other sources alone', () => {
    const result = applyEdit(film, {
      type: 'cutRanges',
      source: 'source-2',
      ranges: [{ in: 0, out: 600 }],
    });

    expect(getRanges(result)).toEqual(getRanges(film));
  });

  it('should change and remove one piece and one zoom', () => {
    const changed = applyEdits(layered, [
      { type: 'changePiece', piece: 'piece-1', change: { place: 'bubble' } },
      { type: 'removePiece', piece: 'piece-2' },
      { type: 'addZoom', zoom: { ...zoom, scale: 2 } },
      { type: 'changeZoom', zoom: 'zoom-1', change: { scale: 1.2 } },
    ]);

    expect(changed.pieces).toEqual([
      { ...screen, id: 'piece-1', place: 'bubble' },
    ]);
    expect(changed.zooms.map(({ id, scale }) => [id, scale])).toEqual([
      ['zoom-1', 1.2],
      ['zoom-2', 2],
    ]);
    expect(
      applyEdit(changed, { type: 'removeZoom', zoom: 'zoom-1' }).zooms,
    ).toHaveLength(1);
  });

  it('should put a new screen layer on top and a new sound layer below its kind', () => {
    const result = applyEdits(film, [
      { type: 'addTrack', track: { kind: 'screen', name: 'Phone' } },
      { type: 'addTrack', track: { kind: 'effect', name: 'Clicks' } },
      { type: 'addTrack', track: { kind: 'room', name: 'Room' } },
    ]);

    expect(result.tracks.map(({ id }) => id)).toEqual([
      'zoom',
      'screen-2',
      'screen-1',
      'face',
      'voice',
      'effect-1',
      'effect-2',
      'music-1',
      'room-1',
    ]);
  });

  it('should put a screen layer above the face when there is none', () => {
    const result = applyEdits(film, [
      { type: 'removeTrack', track: 'screen-1' },
      { type: 'addTrack', track: { kind: 'screen', name: 'Screen' } },
    ]);

    expect(result.tracks.map(({ id }) => id).slice(0, 3)).toEqual([
      'zoom',
      'screen-1',
      'face',
    ]);
  });

  it('should remove a layer with its pieces', () => {
    const result = applyEdit(layered, {
      type: 'removeTrack',
      track: 'screen-1',
    });

    expect(result.pieces.map(({ id }) => id)).toEqual(['piece-2']);
  });

  it.each(['face', 'voice', 'zoom', 'gone'])(
    'should not remove the layer %s',
    (track) => {
      expect(applyEdit(layered, { type: 'removeTrack', track })).toBe(layered);
    },
  );

  it('should rename the film', () => {
    expect(applyEdit(film, { type: 'rename', name: 'Teaser' }).name).toBe(
      'Teaser',
    );
  });

  it.each<[string, Edit]>([
    ['face', { type: 'removeClip', clip: 'clip-1' }],
    ['zoom', { type: 'removeZoom', zoom: 'zoom-1' }],
    ['screen-1', { type: 'addPiece', piece: screen }],
    ['screen-1', { type: 'removePiece', piece: 'piece-1' }],
    ['screen-1', { type: 'removeTrack', track: 'screen-1' }],
    [
      'music-1',
      { type: 'changePiece', piece: 'piece-1', change: { track: 'music-1' } },
    ],
  ])('should leave the locked layer %s as it is', (track, edit) => {
    const locked = applyEdit(layered, {
      type: 'changeTrack',
      track,
      change: { isLocked: true },
    });

    expect(applyEdit(locked, edit)).toBe(locked);
  });
});
