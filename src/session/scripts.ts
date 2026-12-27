import { listScriptWords, readScript } from '#speech';

import type { Film } from '#film';
import type { ScriptItem, ScriptWord, Transcripts } from '#speech';

import type { Marking, WordKey } from './state';

/** film as a text with its words in one list */
export interface Script {
  items: ScriptItem[];
  words: ScriptWord[];
}

const scripts = new WeakMap<Film, Script & { transcripts: Transcripts }>();

/**
 * reads a film as a text once and remembers it
 * @param film film to read
 * @param transcripts what is said in its sources
 * @returns passages, missing lines and words
 */
export function getScript(film: Film, transcripts: Transcripts): Script {
  const known = scripts.get(film);

  if (known?.transcripts === transcripts) {
    return known;
  }

  const items = readScript(film, transcripts);
  const script = { items, transcripts, words: listScriptWords(items) };

  scripts.set(film, script);

  return script;
}

/**
 * finds where the marking begins and ends
 * @param words all words of the script
 * @param marking first and last word that were touched
 * @returns positions in the script, nothing when the words are gone
 */
export function findMarkedSpan(
  words: ScriptWord[],
  marking?: Marking,
): { first: number; last: number } | undefined {
  if (!marking) {
    return undefined;
  }

  const ends = [
    findWord(words, marking.anchor),
    findWord(words, marking.focus),
  ];

  return ends.includes(-1)
    ? undefined
    : { first: Math.min(...ends), last: Math.max(...ends) };
}

/**
 * finds the words that are marked
 * @param words all words of the script
 * @param marking first and last word that were touched
 * @returns words in the order of the script, none when they are gone
 */
export function listMarkedWords(
  words: ScriptWord[],
  marking?: Marking,
): ScriptWord[] {
  const span = findMarkedSpan(words, marking);

  return span ? words.slice(span.first, span.last + 1) : [];
}

/**
 * finds a word of the script
 * @param words all words of the script
 * @param key word to find
 * @returns its position, or -1 when the script does not have it any more
 */
export function findWord(words: ScriptWord[], key: WordKey): number {
  const isSame = (word: ScriptWord): boolean =>
    word.source === key.source && word.index === key.index;
  const exact = words.findIndex(
    (word) => isSame(word) && word.clip === key.clip,
  );

  // a word that was cut or brought back has another clip now
  return exact >= 0 ? exact : words.findIndex(isSame);
}
