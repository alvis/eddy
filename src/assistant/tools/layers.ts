import { z } from 'zod';

import { layoutFilm, toFrames } from '#film';

import { findInFilm, momentSchema } from '../moments';
import { addToLayer, findPiece } from '../placing';
import { defineEdit } from '../tool';
import { findSource, ToolError } from '../workbench';

/** fade of music at its start and end, in seconds */
const MUSIC_FADE = 1.5;

/** softest and loudest setting of a sound in decibels, as the window has them */
const LOUDNESS = { softest: -60, loudest: 12 };

/** longest time something is shown or played, in seconds */
const LONGEST = 3600;

/** smallest and largest zoom that Eddy uses, in times */
const ZOOM = { smallest: 1.05, largest: 3 };

const decibelSchema = z
  .number()
  .min(LOUDNESS.softest)
  .max(LOUDNESS.loudest)
  .describe('Loudness in decibels, 0 leaves the sound as it is.');

const secondsSchema = z.number().positive().max(LONGEST);

const placeSchema = z
  .enum(['full', 'bubble', 'left', 'right', 'corner'])
  .describe(
    'full covers the face, bubble keeps the face in a circle over the screen, left and right share the picture with the face, corner shows a small screen over the face.',
  );

const atSchema = momentSchema.describe(
  'Moment of the main lane where it begins, so it moves along with these words.',
);

/** tools that work on the layers beside the main lane */
export const LAYER_TOOLS = [
  defineEdit({
    name: 'show_screen',
    group: 'finish',
    title: 'Show a screen or picture',
    description:
      'Shows a screen recording, another video or a picture over the main lane while the person goes on speaking.',
    schema: z.object({
      recording: z.string().describe('What to show.'),
      from_second: z
        .number()
        .nonnegative()
        .default(0)
        .describe('Second of the shown recording at which it begins.'),
      at: atSchema,
      seconds: secondsSchema.describe('How long it is shown.'),
      place: placeSchema,
    }),
    plan: (bench, input) => {
      const source = findSource(bench.film, input.recording);

      if (source.kind === 'audio') {
        throw new ToolError(`${source.id} has no picture. Use add_sound.`);
      }

      return addToLayer(bench, source, {
        ...input,
        kind: 'screen',
        from: input.from_second,
        looks: { place: input.place },
        title: `Show ${source.name}`,
      });
    },
  }),
  defineEdit({
    name: 'add_sound',
    group: 'finish',
    title: 'Add music or a sound',
    description:
      'Puts music, a sound effect or the sound of a room under the film. Music under a voice is usually between -26 and -18 decibels.',
    schema: z.object({
      recording: z.string().describe('What to play.'),
      kind: z.enum(['music', 'effect', 'room']),
      from_second: z.number().nonnegative().default(0),
      at: atSchema,
      seconds: secondsSchema
        .optional()
        .describe('How long it plays, to its end without it.'),
      decibels: decibelSchema,
    }),
    plan: (bench, input) => {
      const { film } = bench;
      const source = findSource(film, input.recording);
      const fade = toFrames(MUSIC_FADE, film.rate);

      if (!source.hasSound) {
        throw new ToolError(`${source.id} has no sound.`);
      }

      return addToLayer(bench, source, {
        ...input,
        from: input.from_second,
        looks: {
          gain: input.decibels,
          ...(input.kind === 'music' && { fadeIn: fade, fadeOut: fade }),
        },
        title: `Play ${source.name}`,
      });
    },
  }),
  defineEdit({
    name: 'change_piece',
    group: 'finish',
    title: 'Change a screen or sound',
    description:
      'Changes a screen, picture or sound that is on a layer already: its place, its length or its loudness.',
    schema: z.object({
      piece: z.string().describe('Such as piece-2.'),
      place: placeSchema.optional(),
      seconds: secondsSchema.optional(),
      decibels: decibelSchema.optional(),
    }),
    plan: ({ film }, { piece: id, place, seconds, decibels }) => {
      const { start, source } = findPiece(film, id);

      return {
        edits: [
          {
            type: 'changePiece',
            piece: id,
            change: {
              ...(place && { place }),
              ...(seconds && { length: toFrames(seconds, film.rate) }),
              ...(decibels !== undefined && { gain: decibels }),
            },
          },
        ],
        title: `Change ${source.name}`,
        frame: start,
      };
    },
  }),
  defineEdit({
    name: 'remove_piece',
    group: 'finish',
    title: 'Take a screen or sound away',
    description: 'Takes a screen, picture or sound off its layer.',
    schema: z.object({ piece: z.string() }),
    plan: ({ film }, { piece }) => {
      const { start, source } = findPiece(film, piece);

      return {
        edits: [{ type: 'removePiece', piece }],
        title: `Take ${source.name} away`,
        frame: start,
      };
    },
  }),
  defineEdit({
    name: 'add_zoom',
    group: 'finish',
    title: 'Zoom in',
    description:
      'Moves the picture closer for a moment and back again: on a face for a sentence that matters (about 1.15 to 1.3 times), on a screen to make something readable (1.5 to 2.5 times). Watch the recording first when you do not know where something is. Too many zooms tire the viewer.',
    schema: z.object({
      at: atSchema,
      seconds: secondsSchema,
      scale: z.number().min(ZOOM.smallest).max(ZOOM.largest),
      x: z
        .number()
        .min(0)
        .max(1)
        .describe('Center from 0 at the left to 1 at the right.'),
      y: z
        .number()
        .min(0)
        .max(1)
        .describe('Center from 0 at the top to 1 at the bottom.'),
    }),
    plan: (bench, { at, seconds, ...view }) => {
      const { film } = bench;
      const { clip, at: first, frame: start } = findInFilm(bench, at);
      const length = toFrames(seconds, film.rate);
      const isTaken = layoutFilm(film).zooms.some(
        (zoom) => zoom.start < start + length && zoom.end > start,
      );

      if (isTaken) {
        throw new ToolError('There is a zoom at this moment already.');
      }

      return {
        edits: [
          {
            type: 'addZoom',
            zoom: { clip: clip.id, at: first, length, ...view },
          },
        ],
        title: 'Zoom in',
        frame: start,
      };
    },
  }),
  defineEdit({
    name: 'remove_zoom',
    group: 'finish',
    title: 'Take a zoom away',
    description: 'Takes a zoom away.',
    schema: z.object({ zoom: z.string().describe('Such as zoom-1.') }),
    plan: ({ film }, { zoom: id }) => {
      const placed = layoutFilm(film).zooms.find(({ zoom }) => zoom.id === id);

      if (!placed) {
        throw new ToolError(`There is no ${id}. Read the film again.`);
      }

      return {
        edits: [{ type: 'removeZoom', zoom: id }],
        title: 'Take a zoom away',
        frame: placed.start,
      };
    },
  }),
  defineEdit({
    name: 'change_layer',
    group: 'finish',
    title: 'Change the sound of a layer',
    description:
      'Makes everything on a layer louder or softer, or silent, such as the voice or the music.',
    schema: z.object({
      layer: z.string().describe('Such as voice or music-1.'),
      decibels: decibelSchema.optional(),
      is_muted: z.boolean().optional(),
    }),
    plan: ({ film }, { layer, decibels, is_muted: isMuted }) => {
      const track = film.tracks.find(({ id }) => id === layer);

      if (!track || track.isLocked) {
        throw new ToolError(
          track
            ? `The person locked ${track.name}.`
            : `There is no layer ${layer}. There are: ${film.tracks.map(({ id }) => id).join(', ')}.`,
        );
      }

      return {
        edits: [
          {
            type: 'changeTrack',
            track: layer,
            change: {
              ...(decibels !== undefined && { gain: decibels }),
              ...(isMuted !== undefined && { isMuted }),
            },
          },
        ],
        title: `Change the sound of ${track.name}`,
        frame: 0,
      };
    },
  }),
];
