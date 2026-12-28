import { z } from 'zod';

/** version of the film file this app reads and writes */
export const FILM_VERSION = 1;

const id = z.string().min(1);
const frame = z.number().int().nonnegative();
const length = z.number().int().positive();

const frameRateSchema = z.object({
  num: z.number().int().positive(),
  den: z.number().int().positive(),
});

const sourceSchema = z.object({
  id,
  /** fingerprint of the file, which names its preview files */
  key: z.string(),
  name: z.string(),
  path: z.string(),
  kind: z.enum(['video', 'audio', 'image']),
  /** duration in film frames, absent for a still picture */
  frames: length.optional(),
  /** upright picture size, absent for sound */
  size: z.object({ width: length, height: length }).optional(),
  hasSound: z.boolean(),
  /** whether the picture needs mapping down to standard range */
  isHdr: z.boolean().optional(),
});

const joinSchema = z.object({
  kind: z.enum(['dissolve', 'push', 'wipe', 'zoom', 'blur', 'black', 'white']),
  frames: length,
});

const clipSchema = z.object({
  id,
  source: id,
  /** first source frame shown */
  in: frame,
  /** source frame after the last one shown */
  out: length,
  /** transition from the previous clip */
  join: joinSchema.optional(),
});

/** position tied to a moment in a clip, so it follows when the film is cut */
const anchorShape = {
  clip: id,
  /** source frame of the clip where it begins */
  at: frame,
  length,
};

const placeSchema = z.enum(['full', 'bubble', 'left', 'right', 'corner']);

const pieceSchema = z.object({
  id,
  track: id,
  source: id,
  ...anchorShape,
  /** first source frame used */
  in: frame,
  /** where a picture goes in the frame */
  place: placeSchema.optional(),
  /** level in decibels, absent when its sound is off */
  gain: z.number().optional(),
  /** fade lengths in frames */
  fadeIn: frame.optional(),
  fadeOut: frame.optional(),
});

const zoomSchema = z.object({
  id,
  ...anchorShape,
  scale: z.number().min(1),
  /** center of the zoom as a share of the picture */
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

const trackSchema = z.object({
  id,
  kind: z.enum(['screen', 'zoom', 'face', 'voice', 'effect', 'room', 'music']),
  name: z.string(),
  isHidden: z.boolean().optional(),
  isMuted: z.boolean().optional(),
  isSolo: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  /** level in decibels */
  gain: z.number().optional(),
});

const lineSchema = z.object({
  id,
  /** title of the scene that begins with this line */
  heading: z.string().optional(),
  /** words to say, in any language */
  text: z.string(),
  /** a few words for each thought, to speak freely */
  points: z.array(z.string()).optional(),
});

const takeSchema = z.object({
  id,
  line: id,
  source: id,
  /** first source frame that belongs to the line */
  in: frame,
  /** source frame after the last one that belongs to it */
  out: length,
  /** words of the line when it was recorded, which may have changed since */
  text: z.string().optional(),
  /** what the screen showed meanwhile */
  screen: z
    .object({
      source: id,
      /** frames the screen recording is ahead of the take, or behind it */
      shift: z.number().int(),
    })
    .optional(),
});

/** contract of `film.json`, the file that holds one film */
export const filmSchema = z.object({
  version: z.literal(FILM_VERSION),
  name: z.string(),
  size: z.object({ width: length, height: length }),
  rate: frameRateSchema,
  sources: z.array(sourceSchema),
  /** layers from top to bottom */
  tracks: z.array(trackSchema),
  /** main lane, played one after the other */
  clips: z.array(clipSchema),
  /** screens and sounds on their own layers */
  pieces: z.array(pieceSchema),
  zooms: z.array(zoomSchema),
  /** language that is spoken, such as `en` or `yue` */
  language: z.string().optional(),
  /** script in its order, empty for a film that is only cut */
  lines: z.array(lineSchema).default([]),
  /** recordings of the lines, oldest first */
  takes: z.array(takeSchema).default([]),
});

/** one film with its footage, cuts and layers */
export type Film = z.infer<typeof filmSchema>;

/** frames per second as a fraction, so 29.97 stays exact */
export type FrameRate = z.infer<typeof frameRateSchema>;

/** file the film takes picture or sound from */
export type Source = z.infer<typeof sourceSchema>;

/** part of a source on the main lane */
export type Clip = z.infer<typeof clipSchema>;

/** transition between two clips */
export type Join = z.infer<typeof joinSchema>;

/** screen or sound on a layer beside the main lane */
export type Piece = z.infer<typeof pieceSchema>;

/** moment where the picture moves closer */
export type Zoom = z.infer<typeof zoomSchema>;

/** layer of the timeline */
export type Track = z.infer<typeof trackSchema>;

/** sentence or thought of the script */
export type Line = z.infer<typeof lineSchema>;

/** part of a source in which somebody says a line */
export type Take = z.infer<typeof takeSchema>;

/** where a screen goes in the frame */
export type Place = z.infer<typeof placeSchema>;
