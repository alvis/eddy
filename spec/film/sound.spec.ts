import { describe, expect, it } from 'vitest';

import {
  applyEdits,
  createFilm,
  findPauses,
  formatTime,
  isSoundTrack,
  mixTracks,
  toFrames,
  toSeconds,
} from '#film';

import { film } from './fixtures';

const rate = { num: 30, den: 1 };
const ntsc = { num: 30_000, den: 1001 };

describe('fn:mixTracks', () => {
  it('should leave out muted layers and use the level of the others', () => {
    const mixed = applyEdits(film, [
      { type: 'changeTrack', track: 'effect-1', change: { isMuted: true } },
      { type: 'changeTrack', track: 'music-1', change: { gain: -14 } },
    ]);

    expect(mixTracks(mixed).get('voice')).toBe(0);
    expect(mixTracks(mixed).get('music-1')).toBe(-14);
    expect(mixTracks(mixed).has('effect-1')).toBe(false);
  });

  it('should hear only the solo layers when there are any', () => {
    const solo = applyEdits(film, [
      { type: 'changeTrack', track: 'voice', change: { isSolo: true } },
    ]);

    expect([...mixTracks(solo).keys()]).toEqual(['voice']);
  });
});

describe('fn:isSoundTrack', () => {
  it('should tell sounds from pictures', () => {
    expect(
      film.tracks.filter((track) => isSoundTrack(track)).map(({ id }) => id),
    ).toEqual(['voice', 'effect-1', 'music-1']);
  });
});

describe('fn:findPauses', () => {
  const source = { frames: 900 };

  it('should leave a breath around speech and keep short pauses', () => {
    const silences = [
      { start: 2, end: 4 },
      { start: 10, end: 10.5 },
    ];

    expect(findPauses(source, silences, { rate })).toEqual([
      { in: 66, out: 116 },
    ]);
  });

  it('should cut the quiet beginning and end completely', () => {
    const silences = [
      { start: 0, end: 1.5 },
      { start: 28, end: 30.01 },
    ];

    expect(findPauses(source, silences, { rate })).toEqual([
      { in: 0, out: 41 },
      { in: 846, out: 900 },
    ]);
  });

  it('should skip a pause that is all breath', () => {
    expect(
      findPauses({}, [{ start: 0.5, end: 0.7 }], {
        rate,
        options: { shortest: 0.1, lead: 0.1, tail: 0.1 },
      }),
    ).toEqual([]);
  });
});

describe('fn:formatTime', () => {
  it('should write minutes, seconds and frames', () => {
    expect([0, 95, 1950].map((frames) => formatTime(frames, rate))).toEqual([
      '0:00.00',
      '0:03.05',
      '1:05.00',
    ]);
    expect(formatTime(30, ntsc)).toBe('0:01.00');
  });
});

describe('fn:toFrames', () => {
  it('should round to the nearest frame and back without drift', () => {
    expect(toFrames(3600, ntsc)).toBe(107_892);
    expect(toSeconds(107_892, ntsc)).toBeCloseTo(3599.996, 3);
  });
});

describe('fn:createFilm', () => {
  it('should take another picture format', () => {
    const tall = createFilm('Short', { size: { width: 1080, height: 1920 } });

    expect(tall).toMatchObject({
      size: { width: 1080, height: 1920 },
      rate: { num: 30, den: 1 },
    });
  });
});
