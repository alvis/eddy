import { changeWords, cutWords, restoreWords } from '#speech';

import { getScript, listMarkedWords } from './scripts';

import type { ScriptWord } from '#speech';

import type { SessionStore } from './state';

/**
 * cuts the marked words out of the film
 * @param store store of the open film
 */
export function cutMarked(store: SessionStore): void {
  const { history, transcripts, edit } = store.getState();
  const words = listMarked(store).filter(({ clip }) => clip !== undefined);

  edit(cutWords(history.film, transcripts, words), {
    label: `Cut ${count(words)}`,
  });
}

/**
 * shows the marked words again that were cut out
 * @param store store of the open film
 */
export function restoreMarked(store: SessionStore): void {
  const { history, transcripts, edit } = store.getState();
  const words = listMarked(store).filter(({ clip }) => clip === undefined);

  edit(restoreWords(history.film, transcripts, words), {
    label: `Brought back ${count(words)}`,
  });
}

/**
 * plans other words for the marked ones, which are recorded later
 * @param store store of the open film
 * @param text words to say instead
 */
export function changeMarked(store: SessionStore, text: string): void {
  const { history, transcripts, edit } = store.getState();
  const words = listMarked(store);

  edit(changeWords(history.film, transcripts, { words, text }), {
    label: `Wrote other words for ${count(words)}`,
  });
}

/**
 * finds the marked words
 * @param store store of the open film
 * @returns words in the order of the script
 */
function listMarked(store: SessionStore): ScriptWord[] {
  const { history, transcripts, marking } = store.getState();

  return listMarkedWords(getScript(history.film, transcripts).words, marking);
}

/**
 * counts words
 * @param words words of the script
 * @returns number with the right form of the noun
 */
function count(words: ScriptWord[]): string {
  return words.length === 1 ? 'a word' : `${words.length} words`;
}
