import { describe, expect, it } from 'vitest';

import { Listener } from '../../../src/features/recording/capture/listener';

import type { SoundVerdict } from '../../../src/features/recording/capture';

/** time between two measurements, in seconds */
const STEP = 0.05;

// a room for four seconds, then a voice with short breaths
const listen = (
  room: number,
  voice: number,
): { listener: Listener; voiced: boolean[] } => {
  const listener = new Listener();
  const moments = Array.from({ length: 160 }, (_, index) =>
    index < 80 || index % 20 < 4 ? room : voice,
  );

  return {
    listener,
    voiced: moments.map((loudness) => listener.listen(loudness, STEP)),
  };
};

describe('cl:Listener', () => {
  it.each<[SoundVerdict, number, number]>([
    ['calm', -60, -58],
    ['faint', -65, -35],
    ['good', -60, -10],
    ['loud', -60, -0.5],
    ['noisy', -38, -10],
    ['silent', -90, -90],
  ])('should call it %s', (verdict, room, voice) => {
    expect(listen(room, voice).listener.verdict).toBe(verdict);
  });

  it('should tell the voice from the room', () => {
    const { voiced } = listen(-40, -15);

    expect(voiced.slice(0, 80)).not.toContain(true);
    expect(voiced.slice(84, 100)).not.toContain(false);
  });

  it('should forget what was long ago', () => {
    const { listener } = listen(-60, -0.5);

    for (let seconds = 0; seconds < 9; seconds += STEP) {
      listener.listen(-60, STEP);
    }

    expect(listener.verdict).toBe('calm');
  });

  it('should say that nothing arrives before the first sound', () => {
    expect(new Listener().verdict).toBe('silent');
  });
});
