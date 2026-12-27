import { estimateSeconds } from '#film';

import type { LevelSpan } from './stretches';

/** how much a loud moment between two words counts against the expected length of a word */
const LOUD_WEIGHT = 6;

/** share by which the length of a word usually differs from the estimate */
const LENGTH_SPREAD = 0.45;

/** part of that difference which does not depend on the length, in levels */
const LENGTH_SLACK = 6;

/** shortest word, in levels */
const SHORTEST_WORD = 5;

/** how far from its expected place a word may end, in levels and as a share */
const REACH = 60;
const REACH_SHARE = 0.25;

/** levels around a moment that tell whether it is quiet, about one syllable on each side */
const DIP_WINDOW = 12;

/** cheapest way to lay out the words up to one of them */
interface Layout {
  /** cost for each level the word may end at */
  costs: Map<number, number>;
  /** where the word then begins */
  starts: Map<number, number>;
}

/**
 * estimates where each word ends, for when no word model is there
 *
 * The words are laid out by their expected length, and each border moves to a
 * quiet moment close by. It works in every language, as it needs no knowledge
 * of how words sound, but it is only right where a speaker makes short pauses.
 * @param words words in the order they are said
 * @param levels loudness of the recording on an even scale
 * @param stretch part of the recording that holds exactly these words
 * @returns level at which each word ends, the last one at the end of the part
 */
export function alignLoudness(
  words: string[],
  levels: ArrayLike<number>,
  stretch: LevelSpan,
): number[] {
  const total = stretch.end - stretch.start;
  const estimates = words.map((word) => estimateSeconds(word));
  const sum = estimates.reduce((a, b) => a + b, 0);
  const lengths = estimates.map((seconds) => (seconds / sum) * total);
  const shortest = Math.min(SHORTEST_WORD, Math.floor(total / words.length));
  const reach = Math.max(REACH, total * REACH_SHARE);
  const loudness = measureBorders(levels, stretch);
  const layouts: Layout[] = [];
  let center = 0;

  for (const [index, length] of lengths.entries()) {
    const isLast = index === words.length - 1;

    center += length;
    layouts.push(
      layWord(layouts.at(-1)?.costs ?? new Map([[0, 0]]), {
        length,
        shortest,
        from: isLast ? total : Math.max(1, Math.round(center - reach)),
        to: isLast ? total : Math.min(total - 1, Math.round(center + reach)),
        getCost: (end) => (isLast ? 0 : loudness[end]! * LOUD_WEIGHT),
      }),
    );
  }

  const ends: number[] = [];
  let end = total;

  for (const { starts } of layouts.toReversed()) {
    ends.unshift(stretch.start + end);
    end = starts.get(end)!;
  }

  return ends;
}

/**
 * finds the cheapest place for one more word
 * @param before costs for each level at which the word before it may end
 * @param word what is known about the word
 * @param word.length expected length in levels
 * @param word.shortest shortest length in levels
 * @param word.from first level it may end at
 * @param word.to last level it may end at
 * @param word.getCost cost of a border at a level
 * @returns costs for each level it may end at
 */
function layWord(
  before: Map<number, number>,
  word: {
    length: number;
    shortest: number;
    from: number;
    to: number;
    getCost: (end: number) => number;
  },
): Layout {
  const { length, shortest, from, to, getCost } = word;
  const costs = new Map<number, number>();
  const starts = new Map<number, number>();

  for (let end = from; end <= to; end++) {
    for (const [start, cost] of before) {
      const difference =
        (end - start - length) / (length * LENGTH_SPREAD + LENGTH_SLACK);
      const sum = cost + difference ** 2 + getCost(end);

      if (end - start < shortest || sum >= (costs.get(end) ?? Infinity)) {
        continue;
      }

      costs.set(end, sum);
      starts.set(end, start);
    }
  }

  return { costs, starts };
}

/**
 * tells how unlikely each moment is a border between words
 * @param levels loudness of the recording
 * @param stretch part to look at
 * @returns 0 for silence between loud sounds, 1 for the loudest sounds
 */
function measureBorders(
  levels: ArrayLike<number>,
  stretch: LevelSpan,
): number[] {
  const values = Array.from(
    { length: stretch.end - stretch.start },
    (_, index) => levels[stretch.start + index]!,
  );
  const range = Math.max(1, Math.max(...values) - Math.min(...values));

  return values.map((value, index) => {
    const before = values.slice(Math.max(0, index - DIP_WINDOW), index + 1);
    const after = values.slice(index, index + DIP_WINDOW + 1);
    const depth = Math.min(Math.max(...before), Math.max(...after)) - value;

    return 1 - depth / range;
  });
}
