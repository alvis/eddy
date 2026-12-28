import { describe, expect, it } from 'vitest';

import { findSilences, findSpeech } from '#film';

// builds levels from pairs of value and length in hundredths of a second
const createLevels = (
  ...parts: Array<[level: number, length: number]>
): Uint8Array =>
  Uint8Array.from(
    parts.flatMap(([level, length]) => Array.from({ length }, () => level)),
  );

describe('fn:findSilences', () => {
  it('should find the quiet parts around speech in a noisy room', () => {
    const levels = createLevels([90, 50], [200, 100], [95, 80], [210, 120]);

    expect(findSilences(levels)).toEqual([
      { start: 0, end: 0.5 },
      { start: 1.5, end: 2.3 },
    ]);
  });

  it('should hear a click as part of the silence', () => {
    const levels = createLevels([200, 100], [40, 60], [200, 5], [40, 60]);

    expect(findSilences(levels)).toEqual([{ start: 1, end: 2.25 }]);
  });

  it('should find one silence in a recording without sound', () => {
    expect(findSilences(createLevels([0, 200]))).toEqual([
      { start: 0, end: 2 },
    ]);
    expect(findSilences(new Uint8Array())).toEqual([]);
  });
});

describe('fn:findSpeech', () => {
  const rate = { num: 30, den: 1 };

  it('should leave out the silence before and after the words', () => {
    const levels = createLevels(
      [20, 100],
      [200, 100],
      [20, 50],
      [200, 100],
      [20, 150],
    );

    // the picture is often a little longer than the sound
    expect(findSpeech({ frames: 153 }, levels, rate)).toEqual({
      in: 26,
      out: 111,
    });
  });

  it('should keep a recording that has nothing else, or no words at all', () => {
    const whole = { in: 0, out: 60 };

    expect(findSpeech({ frames: 60 }, [], rate)).toEqual(whole);
    expect(findSpeech({ frames: 60 }, createLevels([200, 200]), rate)).toEqual(
      whole,
    );
    expect(findSpeech({ frames: 60 }, createLevels([0, 200]), rate)).toEqual(
      whole,
    );
  });
});
