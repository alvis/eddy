/** letters of the latest words that are looked up */
const TAIL = 24;

/** fewest letters that say where somebody is */
const SHORTEST = 5;

/** letters ahead of the last place that are searched, about two sentences */
const REACH = 160;

/** share of the letters that may differ, as numbers and names are often misheard */
const TOLERANCE = 0.34;

/** letters of distance that count as much as one wrong letter */
const DISTANCE_PER_ERROR = 20;

/** going back is rarer than going on, so it needs a clearer match */
const BACK_PENALTY = 2;

/**
 * keeps only what is said, so writing and hearing can be compared
 * @param text text in any language
 * @returns letters and digits without accents, signs and spaces
 */
export function toLetters(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]/gu, '');
}

/**
 * finds the place in a script that the latest words belong to
 * @param script letters of the script
 * @param heard letters of everything that was heard
 * @param options where to look
 * @param options.from letters of the script that were already said
 * @returns letters of the script that are said now, nothing when the words are not in it
 */
export function findHeard(
  script: string,
  heard: string,
  options: { from: number },
): number | undefined {
  const { from } = options;
  const tail = heard.slice(-TAIL);

  if (tail.length < Math.min(SHORTEST, script.length)) {
    return undefined;
  }

  const limit = Math.min(script.length, from + REACH);
  const errors = countErrors(script.slice(0, limit), tail);
  let best: { end: number; cost: number } | undefined;

  for (const [end, wrong] of errors.entries()) {
    const distance =
      end < from ? (from - end) * BACK_PENALTY : Math.max(0, end - from - TAIL);
    const cost = wrong + distance / DISTANCE_PER_ERROR;

    if (wrong <= tail.length * TOLERANCE && (!best || cost < best.cost)) {
      best = { end, cost };
    }
  }

  return best?.end;
}

/**
 * compares some letters with every place of a script
 * @param script letters of the script
 * @param tail letters to find
 * @returns fewest wrong, missing or extra letters for a match that ends at each place
 */
function countErrors(script: string, tail: string): number[] {
  // a match may begin anywhere, so no place costs anything at first
  let row = Array.from({ length: script.length + 1 }, () => 0);

  for (let index = 0; index < tail.length; index++) {
    const next = [index + 1];

    for (let end = 1; end <= script.length; end++) {
      next.push(
        Math.min(
          row[end - 1]! + (script[end - 1] === tail[index] ? 0 : 1),
          row[end]! + 1,
          next[end - 1]! + 1,
        ),
      );
    }

    row = next;
  }

  return row;
}
