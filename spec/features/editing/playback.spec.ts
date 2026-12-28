import { describe, expect, it } from 'vitest';

import { applyEdits, layoutFilm } from '#film';

import { crossPictures } from '../../../src/features/editing/playback/looks';
import { planPlayback } from '../../../src/features/editing/playback/plan';

import { film } from '../../film/fixtures';

import type { Edit, NewPiece } from '#film';

import type { Deck } from '../../../src/features/editing/playback/plan';

const whole = { x: 0, y: 0, width: 1920, height: 1080 };

const screen = {
  track: 'screen-1',
  source: 'source-2',
  clip: 'clip-1',
  at: 150,
  in: 0,
  length: 100,
} satisfies NewPiece;

const song = { ...screen, track: 'music-1', source: 'source-3' };

const planAt = (
  frame: number,
  edits: Edit[] = [],
): ReturnType<typeof planPlayback> => {
  const changed = applyEdits(film, edits);

  return planPlayback(changed, layoutFilm(changed), frame);
};

const findDeck = (decks: Deck[], id: string): Deck | undefined =>
  decks.find((deck) => deck.id === id);

describe('fn:crossPictures', () => {
  it.each([
    'dissolve',
    'push',
    'wipe',
    'zoom',
    'blur',
    'black',
    'white',
  ] as const)(
    'should begin %s with the leaving picture and end with the arriving one',
    (kind) => {
      const start = crossPictures(kind, 0);
      const end = crossPictures(kind, 1);

      expect(start.leaving).toEqual({
        ...start.leaving,
        ...(start.leaving.opacity !== undefined && { opacity: 1 }),
        ...(start.leaving.scale !== undefined && { scale: 1 }),
      });
      expect(
        [
          start.arriving.opacity === 0,
          start.arriving.shift === 1,
          start.arriving.reveal === 0,
        ].filter(Boolean),
      ).toHaveLength(1);
      expect(end.arriving.opacity ?? 1).toBe(1);
      expect(end.arriving.shift ?? 0).toBe(0);
      expect(end.arriving.reveal ?? 1).toBe(1);
    },
  );

  it('should show only the color in the middle of a dip', () => {
    expect(crossPictures('black', 0.5)).toEqual({
      leaving: { opacity: 0 },
      arriving: { opacity: expect.closeTo(0.34, 1) },
      color: '#000',
    });
    expect(crossPictures('white', 0.2).arriving.opacity).toBeLessThan(0.05);
    expect(crossPictures('white', 0.2).color).toBe('#fff');
  });

  it('should blur most in the middle', () => {
    expect(crossPictures('blur', 0.5)).toEqual({
      leaving: { blur: 1 },
      arriving: { blur: 1, opacity: 0.5 },
    });
  });
});

describe('fn:planPlayback', () => {
  it('should play the clip under the playhead', () => {
    const { decks, face, color } = planAt(20);

    expect(decks).toEqual([
      {
        id: 'clip-1',
        source: film.sources[0],
        sourceFrame: 120,
        isRunning: true,
        volume: 1,
        picture: {
          box: whole,
          order: 0,
          look: {},
          view: undefined,
          isFace: true,
        },
      },
    ]);
    expect(face).toEqual({ box: whole, order: 0 });
    expect(color).toBeUndefined();
  });

  it('should open the next clip early and let it run before the cut', () => {
    const waiting = findDeck(planAt(60).decks, 'clip-2');
    const running = findDeck(planAt(97).decks, 'clip-2');

    // a quarter of a second at 30 frames is 8 frames
    expect(waiting).toMatchObject({ sourceFrame: 292, isRunning: false });
    expect(running).toMatchObject({
      sourceFrame: 297,
      isRunning: true,
      volume: 0,
      picture: undefined,
    });
  });

  it('should show both clips of a transition', () => {
    const edits: Edit[] = [
      { type: 'setJoin', clip: 'clip-2', join: { kind: 'push', frames: 20 } },
    ];
    const before = planAt(95, edits);
    const after = planAt(105, edits);

    expect(findDeck(before.decks, 'clip-1')).toMatchObject({
      sourceFrame: 195,
      volume: 1,
      picture: { look: { shift: -0.25 } },
    });
    expect(findDeck(before.decks, 'clip-2')).toMatchObject({
      sourceFrame: 295,
      volume: 0,
      picture: { look: { shift: 0.75 } },
    });
    expect(findDeck(after.decks, 'clip-1')).toMatchObject({
      sourceFrame: 205,
      volume: 0,
      picture: { look: { shift: -0.75 } },
    });
    expect(findDeck(after.decks, 'clip-2')?.picture?.look).toEqual({
      shift: 0.25,
    });
  });

  it('should lay a screen over the face, or the face over it', () => {
    const full = planAt(60, [{ type: 'addPiece', piece: screen }]);
    const bubble = planAt(60, [
      { type: 'addPiece', piece: { ...screen, place: 'bubble' } },
    ]);

    expect(full.face.order).toBe(0);
    expect(findDeck(full.decks, 'piece-1')).toMatchObject({
      sourceFrame: 10,
      volume: 0,
      picture: { box: whole, order: 1, isFace: false },
    });
    expect(bubble.face).toMatchObject({ order: 2, box: { isRound: true } });
    expect(findDeck(bubble.decks, 'clip-1')?.picture?.box.isRound).toBe(true);
  });

  it('should fade a sound and follow the level of its layer', () => {
    const edits: Edit[] = [
      {
        type: 'addPiece',
        piece: { ...song, gain: -20, fadeIn: 20, fadeOut: 20 },
      },
    ];
    const volumeAt = (frame: number, more: Edit[] = []): number | undefined =>
      findDeck(planAt(frame, [...edits, ...more]).decks, 'piece-1')?.volume;

    expect(volumeAt(60)).toBeCloseTo(0.05);
    expect(volumeAt(100)).toBeCloseTo(0.1);
    expect(volumeAt(145)).toBeCloseTo(0.025);
    expect(volumeAt(40)).toBe(0);
    expect(
      volumeAt(100, [
        { type: 'changeTrack', track: 'music-1', change: { gain: 20 } },
      ]),
    ).toBeCloseTo(1);
    expect(
      volumeAt(100, [
        { type: 'changeTrack', track: 'music-1', change: { isMuted: true } },
      ]),
    ).toBe(0);
  });

  it('should be silent when the voice is muted', () => {
    const { decks } = planAt(20, [
      { type: 'changeTrack', track: 'voice', change: { isMuted: true } },
    ]);

    expect(decks[0]?.volume).toBe(0);
  });

  it('should hold a still picture without an end', () => {
    const { decks } = planAt(60, [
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
      { type: 'addPiece', piece: { ...screen, source: 'source-4' } },
    ]);

    expect(findDeck(decks, 'piece-1')?.sourceFrame).toBe(10);
  });
});
