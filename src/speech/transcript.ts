import { z } from 'zod';

/** version of the transcript files this app reads and writes */
export const TRANSCRIPT_VERSION = 1;

const seconds = z.number().nonnegative();

const spokenWordSchema = z.object({
  /** the word with the signs and spaces after it */
  shown: z.string(),
  start: seconds,
  end: seconds,
  /** whether it is only a sound of thinking, or a false start */
  isFiller: z.boolean().optional(),
});

const sceneSchema = z.object({
  start: seconds,
  end: seconds,
  /** what the picture shows, in one sentence */
  seen: z.string(),
});

/** contract of the file that holds what is said and seen in one source */
export const transcriptSchema = z.object({
  version: z.literal(TRANSCRIPT_VERSION),
  /** language that is spoken, such as `en`, absent when nobody speaks */
  language: z.string().optional(),
  /** `exact` when the times come from the sounds of the words, `estimated` when only from the loudness */
  timing: z.enum(['exact', 'estimated']),
  words: z.array(spokenWordSchema),
  scenes: z.array(sceneSchema),
});

/** everything that is said and seen in a source, with times in seconds */
export type Transcript = z.infer<typeof transcriptSchema>;

/** word with the time it is said at */
export type SpokenWord = z.infer<typeof spokenWordSchema>;

/** part of a source with what its picture shows */
export type Scene = z.infer<typeof sceneSchema>;
