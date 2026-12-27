/** signs a word model knows, with their numbers */
export type Vocabulary = Record<string, number>;

/** stands for sounds whose letters the model does not know, such as a number */
export const ANY_SOUND = -1;

/** letters of a text in the numbers of a word model */
export interface Spelling {
  /** number of each letter, all words after each other */
  letters: number[];
  /** position of the first letter of each word */
  starts: number[];
}

/** signs that make no sound of their own */
const SILENT = /[\p{P}\p{S}\p{Z}\p{Cf}]/u;

/** a number is written with digits but said with words */
const DIGIT = /\p{N}/u;

/**
 * writes words the way a word model knows them
 * @param words words with their signs
 * @param vocabulary signs the model knows
 * @returns at least one letter for each word
 */
export function spell(words: string[], vocabulary: Vocabulary): Spelling {
  const letters: number[] = [];
  const starts: number[] = [];

  for (const word of words) {
    const start = letters.length;

    starts.push(start);

    for (const sign of word.normalize('NFKC').toLowerCase()) {
      const letter = DIGIT.test(sign) ? undefined : vocabulary[sign];

      if (SILENT.test(sign)) {
        continue;
      }

      if (letter !== undefined) {
        letters.push(letter);
      } else if (letters.length === start || letters.at(-1) !== ANY_SOUND) {
        letters.push(ANY_SOUND);
      }
    }

    if (letters.length === start) {
      letters.push(ANY_SOUND);
    }
  }

  return { letters, starts };
}
