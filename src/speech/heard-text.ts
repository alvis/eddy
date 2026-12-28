import { splitWords } from '#film';

import type { SpokenWord } from './transcript';

/** word before it has a time */
export type HeardWord = Pick<SpokenWord, 'isFiller' | 'shown'>;

/** letters of languages that write no space between two sentences */
const WITHOUT_SPACES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/**
 * splits what was heard into words, in which `[um]` marks what is only a filler
 * @param text what a model wrote down for one part of a recording
 * @param language tag such as `en`, found from the letters when it is not known
 * @returns words that can be put after each other to read the text
 */
export function parseHeardText(text: string, language?: string): HeardWord[] {
  const words: HeardWord[] = [];
  let isFiller = false;

  for (const part of text.trim().split(/([[\]])/)) {
    if (part === '[' || part === ']') {
      isFiller = part === '[';
      continue;
    }

    for (const word of splitWords(part, language)) {
      const last = words.at(-1);

      if (word.text) {
        words.push({ shown: word.shown, ...(isFiller && { isFiller }) });
      } else if (last) {
        // a sign after a bracket belongs to the word before it
        last.shown += word.shown;
      }
    }
  }

  const last = words.at(-1);

  if (last && !WITHOUT_SPACES.test(last.shown)) {
    last.shown = `${last.shown.trimEnd()} `;
  }

  return words;
}
