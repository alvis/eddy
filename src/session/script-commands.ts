import { changeWords, cutWords, restoreWords } from '#speech';

import { getScript, listMarkedWords } from './scripts';

import type { Edit } from '#film';
import type { ScriptWord } from '#speech';

import type { SessionState, SessionStore } from './state';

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
  const { film } = history;
  const words = listMarked(store);
  const { items } = getScript(film, transcripts);
  const passages = items.filter((item) => 'words' in item);
  const line = passages.find((passage) => passage.words.includes(words[0]!))
    ?.line?.id;

  // words of a line change the line, and others become one
  const edits: Edit[] = line
    ? [
        {
          type: 'changeLine',
          line,
          change: {
            text: replaceWords(
              passages
                .filter((passage) => passage.line?.id === line)
                .flatMap((passage) => passage.words),
              words,
              text,
            ),
          },
        },
      ]
    : changeWords(film, transcripts, { words, text });

  edit(edits, { label: `Wrote other words for ${count(words)}` });
}

/**
 * finds fillers such as `um` that the film still shows
 * @param state state of the store
 * @returns words in the order of the script
 */
export function listFillers(
  state: Pick<SessionState, 'history' | 'transcripts'>,
): ScriptWord[] {
  return getScript(state.history.film, state.transcripts).words.filter(
    ({ isFiller, clip }) => isFiller && clip !== undefined,
  );
}

/**
 * cuts every filler out of the film
 * @param store store of the open film
 */
export function cutFillers(store: SessionStore): void {
  const { history, transcripts, edit } = store.getState();
  const fillers = listFillers(store.getState());

  edit(cutWords(history.film, transcripts, fillers), {
    label: `Cut ${count(fillers)} that only fill`,
  });
}

/**
 * writes other words into a text
 * @param all words of the text
 * @param replaced words that make room
 * @param text words to put there
 * @returns whole text without what is cut out
 */
function replaceWords(
  all: ScriptWord[],
  replaced: ScriptWord[],
  text: string,
): string {
  return all
    .filter(
      (word) =>
        // nobody reads an "um" from a script
        (word.clip !== undefined && !word.isFiller) || word === replaced[0],
    )
    .map((word) =>
      word === replaced[0]
        ? `${text.trim()} `
        : replaced.includes(word)
          ? ''
          : word.shown,
    )
    .join('')
    .trim();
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
