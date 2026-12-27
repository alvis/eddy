import { z } from 'zod';

import { applyEdit, toFrames } from '#film';

import { findPhrase, findShown, findSource, ToolError } from './workbench';

import type { Clip, Edit, Film, SourceRange } from '#film';

import type { SourceMoment, Workbench } from './workbench';

const recordingSchema = z
  .string()
  .describe('Name of the recording, such as source-1.');

const wordSchema = z
  .number()
  .int()
  .nonnegative()
  .describe(
    'Number of the first word in its recording, as the script counts it.',
  );

/** words to change, named by what they are */
export const phraseSchema = z.object({
  recording: recordingSchema,
  word: wordSchema,
  text: z
    .string()
    .describe('The words themselves, copied exactly as whole words.'),
});

/** point of a recording */
const pointShape = {
  word: wordSchema.optional(),
  text: z
    .string()
    .optional()
    .describe('The word or few words at this point, copied exactly.'),
  second: z
    .number()
    .nonnegative()
    .optional()
    .describe(
      'Second of the recording. Use it instead of word and text only where nobody speaks.',
    ),
};

/** moment of a recording */
export const momentSchema = z.object({
  recording: recordingSchema,
  ...pointShape,
});

/** moment as Claude names it */
export type Moment = z.output<typeof momentSchema>;

/** part of a recording */
export const partSchema = z.object({
  recording: recordingSchema,
  from: z.object(pointShape).describe('First words, or the second it begins.'),
  to: z.object(pointShape).describe('Last words, or the second it ends.'),
});

/** place in the film, beside something that is already there */
export const placeShape = {
  after: momentSchema
    .optional()
    .describe('Something in the film that comes right before.'),
  before: momentSchema
    .optional()
    .describe(
      'Something in the film that comes right after. Leave out both for the end of the film.',
    ),
};

/** seconds beside a cut that are not worth another one */
const SNAP_SECONDS = 0.3;

/** edits that open the film at a place */
export interface Gap {
  /** splits that are needed */
  edits: Array<Extract<Edit, { type: 'splitClip' }>>;
  /** film after them */
  film: Film;
  /** position for a clip on the main lane */
  index: number;
}

/**
 * finds the frame of a moment
 * @param bench film with its transcripts
 * @param moment moment as Claude names it
 * @param edge whether the words begin or end there
 * @returns moment as a source frame, and one that surely belongs to it
 * @throws {ToolError} when neither words nor a second are given
 */
export function findMoment(
  bench: Workbench,
  moment: Moment,
  edge: 'end' | 'start' = 'start',
): SourceMoment & { inside: number } {
  const { recording, word = 0, text, second } = moment;
  const { film } = bench;

  if (text !== undefined) {
    const { source, words } = findPhrase(bench, { recording, word, text });
    const { in: start, out, heard } = words.at(edge === 'start' ? 0 : -1)!;

    return {
      source: source.id,
      frame: edge === 'start' ? start : out,
      inside: Math.floor((heard.in + heard.out) / 2),
    };
  }

  if (second === undefined) {
    throw new ToolError(
      `Name a moment of ${recording} by word and text, or by second.`,
    );
  }

  const { id, frames = Infinity } = findSource(film, recording);
  const frame = Math.min(toFrames(second, film.rate), frames);

  return {
    source: id,
    frame,
    inside: edge === 'start' ? frame : Math.max(0, frame - 1),
  };
}

/**
 * finds a moment in the film
 * @param bench film with its transcripts
 * @param moment moment as Claude names it
 * @param edge whether the words begin or end there
 * @returns clip that shows it, its source frame and its film frame
 */
export function findInFilm(
  bench: Workbench,
  moment: Moment,
  edge?: 'end' | 'start',
): { clip: Clip; at: number; frame: number } {
  const { source, frame, inside } = findMoment(bench, moment, edge);
  const { clip, start } = findShown(bench.film, { source, frame: inside });
  // the silence around a word may be cut already
  const at = Math.max(clip.in, Math.min(frame, clip.out));

  return { clip, at, frame: start + at - clip.in };
}

/**
 * finds the frames of a part
 * @param bench film with its transcripts
 * @param part part as Claude names it
 * @returns range of source frames
 * @throws {ToolError} when it ends before it begins
 */
export function findPart(
  bench: Workbench,
  part: z.output<typeof partSchema>,
): SourceRange & { source: string } {
  const { recording, from, to } = part;
  const start = findMoment(bench, { recording, ...from });
  const end = findMoment(bench, { recording, ...to }, 'end');

  if (end.frame <= start.frame) {
    throw new ToolError(`This part of ${recording} ends before it begins.`);
  }

  return { source: start.source, in: start.frame, out: end.frame };
}

/**
 * opens the film at a place, in the middle of a clip when needed
 * @param bench film with its transcripts
 * @param place something that comes before or after, the end without it
 * @param place.after what comes before
 * @param place.before what comes after
 * @returns splits and the position between them
 */
export function openGap(
  bench: Workbench,
  place: {
    after?: Moment;
    before?: Moment;
  },
): Gap {
  const { film } = bench;
  const { after, before } = place;

  if (!after && !before) {
    return { edits: [], film, index: film.clips.length };
  }

  const { clip, at } = after
    ? findInFilm(bench, after, 'end')
    : findInFilm(bench, before!);

  return splitAt(film, clip.id, at);
}

/**
 * splits a clip unless the frame is close to its edge
 * @param film film to change
 * @param id clip that shows the frame
 * @param at source frame
 * @returns split and the position it leaves
 */
export function splitAt(film: Film, id: string, at: number): Gap {
  const index = film.clips.findIndex((clip) => clip.id === id);
  const clip = film.clips[index]!;
  const snap = toFrames(SNAP_SECONDS, film.rate);

  if (at - clip.in <= snap || clip.out - at <= snap) {
    const isStart = at - clip.in < clip.out - at;

    return { edits: [], film, index: isStart ? index : index + 1 };
  }

  const edit = { type: 'splitClip', clip: id, at } as const;

  return { edits: [edit], film: applyEdit(film, edit), index: index + 1 };
}
