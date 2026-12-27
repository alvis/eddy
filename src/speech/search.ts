import { splitWords, toFrames } from '#film';

import { listSourceWords } from './source-words';

import type { Film, Source, SourceRange } from '#film';

import type { Transcripts } from './script-view';

/** moment of the footage that fits to a question */
export interface FoundMoment extends SourceRange {
  source: Source;
  /** whether somebody says it, or the picture shows it */
  kind: 'said' | 'seen';
  text: string;
  /** position of the first word in the transcript, for something that is said */
  word?: number;
}

/** moment with how well it fits */
interface Candidate extends FoundMoment {
  score: number;
}

const SENTENCE_END = /[.!?…。！？؟।]/u;

/** words after which a sentence is divided, as some people never stop */
const LONGEST_SENTENCE = 30;

/** results that a person or the assistant can look through */
const DEFAULT_LIMIT = 20;

/** letters that are enough to find `slot` with `slots` */
const SHORTEST_STEM = 4;

/** what the exact words count more than single words */
const PHRASE_BONUS = 1;

/**
 * finds moments of the footage by what is said or seen
 * @param film film whose sources are searched
 * @param transcripts what is said and seen in them
 * @param options what to look for
 * @param options.query words in any order
 * @param options.limit most results
 * @returns moments, the best ones first
 */
export function searchFootage(
  film: Film,
  transcripts: Transcripts,
  options: { query: string; limit?: number },
): FoundMoment[] {
  const { query, limit = DEFAULT_LIMIT } = options;
  const wanted = listTerms(query);

  if (wanted.length === 0) {
    return [];
  }

  return film.sources
    .flatMap((source) => listMoments(film, transcripts, source))
    .map((moment): Candidate => ({
      ...moment,
      score: rate(listTerms(moment.text), wanted),
    }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _, ...moment }) => moment);
}

/**
 * lists everything that is said and seen in a source
 * @param film film the source belongs to
 * @param transcripts what is said and seen
 * @param source source to look at
 * @returns sentences and scenes
 */
function listMoments(
  film: Film,
  transcripts: Transcripts,
  source: Source,
): FoundMoment[] {
  const transcript = transcripts[source.key];

  if (!transcript) {
    return [];
  }

  const said: FoundMoment[] = [];
  let isOpen = false;
  let count = 0;

  for (const word of listSourceWords(source, transcript, film.rate)) {
    const last = said.at(-1);

    if (last && isOpen) {
      last.text += word.shown;
      last.out = word.out;
      count++;
    } else {
      said.push({
        source,
        kind: 'said',
        text: word.shown,
        in: word.in,
        out: word.out,
        word: word.index,
      });
      count = 1;
    }

    isOpen = !SENTENCE_END.test(word.shown) && count < LONGEST_SENTENCE;
  }

  return [
    ...said,
    ...transcript.scenes.map(({ start, end, seen }) => ({
      source,
      kind: 'seen' as const,
      text: seen,
      in: toFrames(start, film.rate),
      out: toFrames(end, film.rate),
    })),
  ];
}

/**
 * tells how well a text answers a question
 * @param terms words of the text
 * @param wanted words of the question
 * @returns share of the words that were found, and more for the exact phrase
 */
function rate(terms: string[], wanted: string[]): number {
  const found = wanted.filter((want) =>
    terms.some(
      (term) =>
        term.startsWith(want) ||
        (term.length >= SHORTEST_STEM && want.startsWith(term)),
    ),
  );
  const isPhrase = ` ${terms.join(' ')} `.includes(` ${wanted.join(' ')} `);

  return found.length / wanted.length + (isPhrase ? PHRASE_BONUS : 0);
}

/**
 * reduces a text to words that can be compared
 * @param text text in any language
 * @returns words in small letters without signs
 */
function listTerms(text: string): string[] {
  return splitWords(text.normalize('NFKC').toLowerCase())
    .map((word) => word.text)
    .filter((term) => term !== '');
}
