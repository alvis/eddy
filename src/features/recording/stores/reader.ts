import { Follower } from '../prompter/follower';
import { listReadLines, listWords, measurePace } from '../prompter/script';

import type { SessionStore } from '#session';

import type { RecordingStore } from './state';

/** silence after the last word that ends a recording, in seconds */
const END_SILENCE = 1.2;

/** text on the prompter, which follows the voice */
export class Reader {
  readonly #session: SessionStore;
  readonly #desk: Pick<RecordingStore, 'getState' | 'setState'>;
  #follower = new Follower([]);
  /** text that the follower knows */
  #text = '';
  #silence = 0;

  /**
   * prepares the text
   * @param session store of the open film
   * @param desk store of the recording desk
   */
  constructor(
    session: SessionStore,
    desk: Pick<RecordingStore, 'getState' | 'setState'>,
  ) {
    this.#session = session;
    this.#desk = desk;
  }

  /**
   * tells whether somebody has stopped after the last word
   * @returns whether the recording can end
   */
  public get isOver(): boolean {
    return this.#follower.isDone && this.#silence >= END_SILENCE;
  }

  /** goes back to the first word */
  public restart(): void {
    this.#text = '';
    this.#silence = 0;
    this.#follow();
  }

  /**
   * lets some time pass
   * @param seconds time since the last call
   * @param isVoiced whether a voice was heard during that time
   */
  public pass(seconds: number, isVoiced: boolean): void {
    this.#silence = isVoiced ? 0 : this.#silence + seconds;
    this.#follow().pass(seconds, isVoiced);
    this.#show();
  }

  /**
   * takes in what a service understood
   * @param text everything that was said since the start
   */
  public hear(text: string): void {
    this.#follow().hear(text);
    this.#show();
  }

  /**
   * goes back or on by hand
   * @param words number of words, negative to go back
   */
  public move(words: number): void {
    this.#follow().move(words);
    this.#show();
  }

  /** shows the word that is said now */
  #show(): void {
    this.#desk.setState({ position: this.#follower.position });
  }

  /**
   * finds the follower of the text, which may be changed while it is read
   * @returns follower at the same place of the new text
   */
  #follow(): Follower {
    const { history, line } = this.#session.getState();
    const { kind } = this.#desk.getState().settings;
    const { film } = history;
    const words = listWords(listReadLines(film, kind, line), film.language);
    const text = words.map(({ shown }) => shown).join('');

    if (text !== this.#text) {
      const { position } = this.#follower;

      this.#follower = new Follower(words, measurePace(film));
      this.#follower.move(this.#text ? position : 0);
      this.#text = text;
    }

    return this.#follower;
  }
}
