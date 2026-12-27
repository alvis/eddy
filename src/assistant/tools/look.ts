import { z } from 'zod';

import { findSilences, layoutFilm, listMissingLines, toFrames } from '#film';
import { listScriptWords, readScript, searchFootage } from '#speech';

import { describeFilm, describeSource } from '../describe';
import { defineLook } from '../tool';
import {
  findSource,
  listWords,
  locate,
  ToolError,
  writeTime,
} from '../workbench';

import type { Film } from '#film';

import type { Workbench } from '../workbench';

/** words of one answer, so a long recording is read in parts */
const MOST_WORDS = 3000;

/** longest part that is watched at once in seconds, which costs less than half a dollar */
const LONGEST_WATCH = 300;

/** pause in seconds that is worth a word */
const LONG_PAUSE = 0.7;

/** places that are listed of each kind */
const MOST_PLACES = 20;

const SECONDS_PER_MINUTE = 60;

/** tools that look at the film without changing it */
export const LOOK_TOOLS = [
  defineLook({
    name: 'read_film',
    group: 'look',
    title: 'Read the film',
    description:
      'Reads the film as a text: its recordings, its script with the number of every word, what is cut out, and what lies on the other layers. Read it before you change anything, and again when the film changed since.',
    schema: z.object({}),
    describe: () => 'Read the film',
    look: describeFilm,
  }),
  defineLook({
    name: 'read_recording',
    group: 'look',
    title: 'Read a recording',
    description:
      'Reads everything that is said and seen in one recording, also the parts that are not in the film. Long recordings come in parts: go on with first_word.',
    schema: z.object({
      recording: z.string(),
      first_word: z.number().int().nonnegative().default(0),
    }),
    describe: ({ recording }) => `Read ${recording}`,
    look: (bench, { recording, first_word: first }) => {
      const source = findSource(bench.film, recording);
      const words = listWords(bench, source);
      const last = first + MOST_WORDS;
      const text = describeSource(bench, source, words.slice(first, last));

      return words.length > last
        ? `${text}\nIt goes on with first_word ${last}.`
        : text;
    },
  }),
  defineLook({
    name: 'search_footage',
    group: 'look',
    title: 'Search the footage',
    description:
      'Finds moments in all recordings by what is said or what the picture shows. Try other words when nothing fits.',
    schema: z.object({ query: z.string() }),
    describe: ({ query }) => `Searched for “${query}”`,
    look: ({ film, transcripts }, { query }) => {
      const found = searchFootage(film, transcripts, { query });

      return found.length === 0
        ? 'Nothing was found.'
        : found
            .map(({ source, kind, text, word, in: from, out }) =>
              [
                `${source.id}, ${writeTime(from, film)} to ${writeTime(out, film)}`,
                kind === 'said' ? `said from word ${word}` : 'seen',
                text.trim(),
              ].join(', '),
            )
            .join('\n');
    },
  }),
  defineLook({
    name: 'watch',
    group: 'look',
    title: 'Watch a part of a recording',
    description: `Lets a model that sees and hears look at a part of a recording and answer one question, for example how a line is said, whether a take has a mistake in the picture, or where on the screen something happens. It costs money, so ask only what the text cannot answer, about ${LONGEST_WATCH} seconds at most.`,
    schema: z.object({
      recording: z.string(),
      question: z.string(),
      from_second: z.number().nonnegative(),
      to_second: z.number().positive(),
    }),
    describe: ({ recording, from_second: from, to_second: to }) =>
      `Watched ${recording} from ${from} to ${to} seconds`,
    look: async (bench, input) => {
      const { recording, question, from_second: start, to_second: end } = input;

      if (end <= start || end - start > LONGEST_WATCH) {
        throw new ToolError(`Choose between 0 and ${LONGEST_WATCH} seconds.`);
      }

      return bench.watch(findSource(bench.film, recording), {
        question,
        start,
        end,
      });
    },
  }),
  defineLook({
    name: 'check_film',
    group: 'look',
    title: 'Check the film',
    description:
      'Measures the film as it is now: length, pace, fillers, long pauses, and lines that are not recorded or have to be recorded again. Use it for a review and after larger changes.',
    schema: z.object({}),
    describe: () => 'Checked the film',
    look: checkFilm,
  }),
];

/**
 * measures the film
 * @param bench film with its transcripts and levels
 * @returns one line for each result
 */
function checkFilm(bench: Workbench): string {
  const { film, transcripts } = bench;
  const { frames } = layoutFilm(film);
  const items = readScript(film, transcripts);
  const words = listScriptWords(items).filter(
    ({ frame }) => frame !== undefined,
  );
  const minutes = frames / toFrames(SECONDS_PER_MINUTE, film.rate);
  const outdated = items
    .filter((item) => 'words' in item)
    .filter(({ isOutdated }) => isOutdated)
    .map(({ line }) => line!.id);
  const missing = listMissingLines(film).map(({ id }) => id);

  return [
    `Length: ${writeTime(frames, film)}.`,
    `Words: ${words.length}, ${minutes > 0 ? Math.round(words.length / minutes) : 0} in a minute.`,
    `Fillers: ${listTimes(
      film,
      words.filter(({ isFiller }) => isFiller).map(({ frame }) => frame!),
    )}.`,
    `Pauses longer than ${LONG_PAUSE} seconds: ${listTimes(film, findShownPauses(bench))}.`,
    `Lines that are not recorded: ${missing.join(', ') || 'none'}.`,
    `Lines that have to be recorded again: ${[...new Set(outdated)].join(', ') || 'none'}.`,
  ].join('\n');
}

/**
 * finds pauses that the main lane shows
 * @param bench film with the levels of its sources
 * @returns film frame of each
 */
function findShownPauses(bench: Workbench): number[] {
  const { film, levels } = bench;

  return film.sources
    .flatMap((source) =>
      findSilences(levels[source.key] ?? [])
        .filter(({ start, end }) => end - start > LONG_PAUSE)
        .map(({ start, end }) => ({
          source: source.id,
          frame: toFrames((start + end) / 2, film.rate),
        })),
    )
    .filter(({ source, frame }) =>
      film.clips.some(
        (clip) =>
          clip.source === source && frame >= clip.in && frame < clip.out,
      ),
    )
    .map((moment) => locate(film, moment))
    .toSorted((a, b) => a - b);
}

/**
 * writes a number of places
 * @param film film they are in
 * @param frames film frames
 * @returns count with the times of the first ones
 */
function listTimes(film: Film, frames: number[]): string {
  const times = frames
    .slice(0, MOST_PLACES)
    .map((frame) => writeTime(frame, film));

  return frames.length > 0
    ? `${frames.length}, at ${times.join(', ')}${frames.length > MOST_PLACES ? ' and more' : ''}`
    : 'none';
}
