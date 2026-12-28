import { QUIETEST } from './meter';

import type { Loudness } from './meter';

/**
 * how good the sound is: a room without a voice, a voice that is too quiet,
 * right, or too loud, a room that is too loud, or no sound at all
 */
export type SoundVerdict =
  'calm' | 'faint' | 'good' | 'loud' | 'noisy' | 'silent';

/** time that is looked at in seconds, long enough to contain a breath */
const MEMORY_SECONDS = 8;

/** share of the time that is surely without a voice */
const ROOM_SHARE = 0.1;

/** how far a voice is above the room, in decibels */
const VOICE_DISTANCE = 12;

/** quieter than any voice in front of a microphone */
const VOICE_FLOOR: Loudness = -48;

/** louder than this and the loudest syllables are cut off */
const LOUD: Loudness = -1.5;

/** a voice whose loudest syllables are quieter than this is too far away */
const FAINT: Loudness = -28;

/** a room as loud as this is heard behind the voice */
const NOISY: Loudness = -42;

/** below this a microphone sends nothing at all */
const DEAD: Loudness = -80;

/** tells a voice from the room behind it */
export class Listener {
  readonly #moments: Array<{ loudness: Loudness; seconds: number }> = [];
  #room: Loudness = QUIETEST;

  /**
   * judges the last seconds
   * @returns the worst that can be said about them
   */
  public get verdict(): SoundVerdict {
    const peak = Math.max(
      QUIETEST,
      ...this.#moments.map(({ loudness }) => loudness),
    );
    const verdicts: Array<[isTrue: boolean, verdict: SoundVerdict]> = [
      [peak < DEAD, 'silent'],
      [peak > LOUD, 'loud'],
      [this.#room > NOISY, 'noisy'],
      [!this.#isVoice(peak), 'calm'],
      [peak < FAINT, 'faint'],
    ];

    return verdicts.find(([isTrue]) => isTrue)?.[1] ?? 'good';
  }

  /**
   * takes in the next moment
   * @param loudness how loud it was
   * @param seconds how long it lasted
   * @returns whether somebody spoke
   */
  public listen(loudness: Loudness, seconds: number): boolean {
    this.#moments.push({ loudness, seconds });

    while (this.#countSeconds() > MEMORY_SECONDS) {
      this.#moments.shift();
    }

    const sorted = this.#moments
      .map((moment) => moment.loudness)
      .toSorted((a, b) => a - b);

    this.#room = sorted[Math.floor(sorted.length * ROOM_SHARE)]!;

    return this.#isVoice(loudness);
  }

  /**
   * tells a voice from the room
   * @param loudness how loud a moment was
   * @returns whether somebody spoke
   */
  #isVoice(loudness: Loudness): boolean {
    return loudness > Math.max(VOICE_FLOOR, this.#room + VOICE_DISTANCE);
  }

  /**
   * measures how much is remembered
   * @returns duration in seconds
   */
  #countSeconds(): number {
    return this.#moments.reduce((sum, { seconds }) => sum + seconds, 0);
  }
}
