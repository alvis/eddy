import { ANY_SOUND } from './spelling';

import type { Spelling } from './spelling';

/** what a word model heard: how well each letter fits to each moment */
export interface Sounds {
  /** one value for each letter of the vocabulary, moment after moment */
  scores: Float32Array;
  moments: number;
  /** numbers of the two signs that are no letter */
  signs: { silence: number; space: number };
}

/** moments in which a word is surely heard, both included */
export interface HeardSpan {
  first: number;
  last: number;
}

/** best way to each state up to one moment */
interface Trail {
  totals: Float64Array;
  /** how many states back each way was the moment before */
  steps: Uint8Array;
  moment: number;
}

/**
 * finds the moments of each word when the text is known
 *
 * Letters and the silences between them form a chain. The best way through it
 * is the one with the highest sum of scores, found moment by moment. An even
 * state is the silence before a letter, an odd one the letter itself.
 * @param sounds what the model heard
 * @param spelling letters of the text
 * @returns moments of each word, nothing when the part is too short for the text
 */
export function alignSounds(
  sounds: Sounds,
  spelling: Spelling,
): HeardSpan[] | undefined {
  const { letters, starts } = spelling;
  const trails: Trail[] = [];

  for (let moment = 0; moment < sounds.moments; moment++) {
    trails.push(advance(sounds, spelling, trails.at(-1)));
  }

  const { totals } = trails.at(-1)!;
  const lastLetter = letters.length * 2 - 1;
  const lastState =
    lastLetter + Number(totals[lastLetter + 1]! >= totals[lastLetter]!);

  if (totals[lastState] === -Infinity) {
    return undefined;
  }

  const heard = traceBack(trails, lastState);

  return starts.map((start, index) => ({
    first: heard.indexOf(start),
    last: heard.lastIndexOf((starts[index + 1] ?? letters.length) - 1),
  }));
}

/**
 * finds the best way to each state one moment later
 * @param sounds what the model heard
 * @param spelling letters of the text
 * @param before ways up to the moment before, absent at the first one
 * @returns ways up to this moment
 */
function advance(sounds: Sounds, spelling: Spelling, before?: Trail): Trail {
  const { letters, starts } = spelling;
  const states = letters.length * 2 + 1;
  const getScore = scoreMoment(sounds, before ? before.moment + 1 : 0);
  const totals = new Float64Array(states).fill(-Infinity);
  const steps = new Uint8Array(states);
  const wordStarts = new Set(starts);

  for (let state = 0; state < states; state++) {
    const position = state >> 1;
    const isLetter = state % 2 === 1;
    // two letters that are the same need a silence between them
    const canSkip = isLetter && letters[position] !== letters[position - 1];
    const ways = before
      ? [state, state - 1, ...(canSkip ? [state - 2] : [])].map(
          (origin) => before.totals[origin] ?? -Infinity,
        )
      : [state < 2 ? 0 : -Infinity];
    const best = Math.max(...ways);

    steps[state] = ways.indexOf(best);
    totals[state] =
      best +
      getScore(isLetter ? letters[position]! : 'silence', {
        canBeSpace: wordStarts.has(position),
      });
  }

  return { totals, steps, moment: before ? before.moment + 1 : 0 };
}

/**
 * follows the best way from its end to its start
 * @param trails best ways up to each moment
 * @param lastState state at the last moment
 * @returns position of the letter that is heard at each moment, -1 for silence
 */
function traceBack(trails: Trail[], lastState: number): number[] {
  const heard: number[] = [];
  let state = lastState;

  for (const { steps } of trails.toReversed()) {
    heard.unshift(state % 2 === 1 ? state >> 1 : -1);
    state -= steps[state]!;
  }

  return heard;
}

/**
 * makes the scores of one moment comparable with those of others
 * @param sounds what the model heard
 * @param moment moment to look at
 * @returns finds the logarithm of the probability of a letter or of silence
 */
function scoreMoment(
  sounds: Sounds,
  moment: number,
): (letter: number | 'silence', options: { canBeSpace: boolean }) => number {
  const size = sounds.scores.length / sounds.moments;
  const scores = sounds.scores.subarray(moment * size, (moment + 1) * size);
  const highest = scores.reduce((a, b) => Math.max(a, b), -Infinity);
  const sum = scores.reduce(
    (total, score) => total + Math.exp(score - highest),
    0,
  );
  const base = highest + Math.log(sum);
  const { silence, space } = sounds.signs;

  return (letter, { canBeSpace }) => {
    const candidates =
      letter === 'silence'
        ? [scores[silence]!, canBeSpace ? scores[space]! : -Infinity]
        : [letter === ANY_SOUND ? highest : scores[letter]!];

    return Math.max(...candidates) - base;
  };
}
