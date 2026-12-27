import { getReason } from '#session';

import { listReadLines } from '../prompter/script';

import type { DeskTools } from './recording-store';

/** service that turns the voice into words, where an account is connected */
export class Ear {
  readonly #tools: DeskTools;
  /** ends the connection, absent while nobody listens */
  #close?: () => void;
  /** counts the tries, so that one that comes too late is given up */
  #round = 0;

  /**
   * prepares the service without calling it
   * @param tools what it works with
   */
  constructor(tools: DeskTools) {
    this.#tools = tools;
  }

  /** begins to listen, unless nothing is there to be followed */
  public async open(): Promise<void> {
    const { get, set, session } = this.#tools;
    const { bridge, history, line } = session.getState();
    const { kind, isFollowing, hasPoints } = get().settings;
    const { language } = history.film;
    const script = listReadLines(history.film, kind, line)
      .map(({ text }) => text)
      .join('\n');
    const round = this.#round;

    if (!isFollowing || hasPoints || !script) {
      return;
    }

    const close = (): void => {
      void bridge.stopListening();
    };

    try {
      await bridge.startListening({ language, script });
      set({ deafness: undefined });

      if (round === this.#round) {
        this.#close = close;
      } else {
        close();
      }
    } catch (error) {
      // the text still follows the pace of the voice
      if (round === this.#round) {
        set({ deafness: getReason(error) });
      }
    }
  }

  /**
   * hands over the next sound, unless nobody listens
   * @param part samples of the voice
   */
  public send(part: Uint8Array): void {
    if (this.#close) {
      void this.#tools.session.getState().bridge.sendSound(part);
    }
  }

  /** ends listening, also when it has not begun yet */
  public close(): void {
    this.#round += 1;
    this.#close?.();
    this.#close = undefined;
  }
}
