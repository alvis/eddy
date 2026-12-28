import { estimateBreath, estimateSpeech } from '#film';

import { findHeard, toLetters } from './hearing';

import type { Word } from '#film';

/** silence that is a breath and not a sound inside a word, in seconds */
const BREATH_SECONDS = 0.3;

/** breaths in the script that a real breath can belong to, in seconds */
const SENTENCE_BREATH = 0.15;

/** share of the way to a sentence end that the pace may be wrong */
const DRIFT = 0.25;

/** words that are always close enough to a breath, in seconds of speech */
const SMALLEST_DRIFT = 0.8;

/** how far the pace may run ahead of the last words that were understood */
const LEAD_SECONDS = 1;

/**
 * finds the place in a script while somebody reads it
 *
 * The voice alone moves the text at the pace of the speaker. Words that a
 * service understood correct the place, and hold the text when the speaker
 * leaves the script.
 */
export class Follower {
  /** seconds of speech until the end of each word */
  readonly #ends: number[] = [];
  /** letters until the end of each word */
  readonly #letters: number[] = [];
  readonly #script: string;
  readonly #words: Word[];
  readonly #pace: number;
  #spoken = 0;
  #silence = 0;
  /** words that were surely said, unknown until a service understood some */
  #understood?: number;

  /**
   * starts at the first word
   * @param words words of the script
   * @param pace how much longer the speaker takes than usual, 1 for the usual
   */
  constructor(words: Word[], pace = 1) {
    let seconds = 0;
    let letters = 0;

    for (const { shown } of words) {
      seconds += estimateSpeech(shown);
      letters += toLetters(shown).length;
      this.#ends.push(seconds);
      this.#letters.push(letters);
    }

    this.#words = words;
    this.#pace = pace;
    this.#script = toLetters(words.map(({ shown }) => shown).join(''));
  }

  /**
   * finds the word that is said now
   * @returns position of the word, the number of words after the last one
   */
  public get position(): number {
    const position = this.#ends.findIndex((end) => end > this.#spoken);

    return position < 0 ? this.#words.length : position;
  }

  /**
   * tells whether the last words were really understood
   * @returns whether the line was read to its end
   */
  public get isDone(): boolean {
    return this.#understood === this.#words.length;
  }

  /**
   * measures the whole script
   * @returns seconds of speech
   */
  get #total(): number {
    return this.#ends.at(-1) ?? 0;
  }

  /**
   * lets some time pass
   * @param seconds time since the last call
   * @param isVoiced whether a voice was heard during that time
   */
  public pass(seconds: number, isVoiced: boolean): void {
    if (isVoiced) {
      const limit =
        this.#understood === undefined
          ? this.#total
          : this.#getSeconds(this.#understood) + LEAD_SECONDS;

      this.#silence = 0;
      this.#spoken = Math.min(
        this.#spoken + seconds / this.#pace,
        Math.max(limit, this.#spoken),
        this.#total,
      );

      return;
    }

    const before = this.#silence;

    this.#silence += seconds;

    if (before < BREATH_SECONDS && this.#silence >= BREATH_SECONDS) {
      this.#breathe();
    }
  }

  /**
   * takes in what a service understood
   * @param text everything that was said since the start
   */
  public hear(text: string): void {
    const end = findHeard(this.#script, toLetters(text), {
      from: this.#letters[(this.#understood ?? 0) - 1] ?? 0,
    });

    if (end === undefined) {
      return;
    }

    this.#understood = this.#letters.filter((count) => count <= end).length;
    this.#spoken = this.#getSeconds(this.#understood);
  }

  /**
   * goes back or on by hand
   * @param words number of words, negative to go back
   */
  public move(words: number): void {
    const position = Math.max(
      0,
      Math.min(this.position + words, this.#words.length),
    );

    this.#spoken = this.#getSeconds(position);
    this.#understood &&= position;
  }

  /**
   * measures the first words
   * @param words number of words
   * @returns seconds of speech until the end of the last one
   */
  #getSeconds(words: number): number {
    return this.#ends[words - 1] ?? 0;
  }

  /** moves to the end of a sentence nearby, where people breathe */
  #breathe(): void {
    const reach = Math.max(SMALLEST_DRIFT, this.#spoken * DRIFT);
    const [nearest] = this.#ends
      .filter(
        (end, index) =>
          estimateBreath(this.#words[index]!) > SENTENCE_BREATH &&
          Math.abs(end - this.#spoken) <= reach,
      )
      .toSorted(
        (a, b) => Math.abs(a - this.#spoken) - Math.abs(b - this.#spoken),
      );

    this.#spoken = nearest ?? this.#spoken;
  }
}
