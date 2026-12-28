import { z } from 'zod';

import { cutPauses, layoutFilm, toFrames, toSeconds } from '#film';

import {
  findInFilm,
  findPart,
  openGap,
  partSchema,
  placeShape,
  splitAt,
} from '../moments';
import { defineEdit } from '../tool';
import { findSource, locate, ToolError } from '../workbench';

import type { Edit, Film, SourceRange } from '#film';

/** transitions of the film with what they look like */
const TRANSITIONS = z.enum([
  'dissolve',
  'push',
  'wipe',
  'zoom',
  'blur',
  'black',
  'white',
  'none',
]);

/** shortest silence that can be cut, in seconds, as speech has gaps as well */
const SHORTEST_PAUSE = 0.3;

/** silence that is felt as a pause, in seconds */
const USUAL_PAUSE = 0.7;

/** shortest transition that can be seen, in seconds */
const SHORTEST_TRANSITION = 0.1;

/** longest transition before it feels like a mistake, in seconds */
const LONGEST_TRANSITION = 3;

/** usual length of a transition in seconds */
const TRANSITION_SECONDS = 0.5;

/** seconds between a cut and the first word after it */
const LONGEST_DISTANCE = 1;

/** tools that work on the main lane */
export const CUT_TOOLS = [
  defineEdit({
    name: 'cut_pauses',
    group: 'cut',
    title: 'Cut the pauses',
    description:
      'Takes out silence between sentences in the whole film at once and leaves a breath around every sentence.',
    permission: 'does',
    schema: z.object({
      shortest: z
        .number()
        .min(SHORTEST_PAUSE)
        .default(USUAL_PAUSE)
        .describe('Seconds from which a pause is cut.'),
    }),
    plan: ({ film, levels }, { shortest }) => {
      const edits = cutPauses(film, levels, { shortest });
      const count = edits.reduce((sum, { ranges }) => sum + ranges.length, 0);
      const [first] = edits;

      if (!first) {
        throw new ToolError('There are no pauses left to cut.');
      }

      return {
        edits,
        title: count === 1 ? 'Cut a pause' : `Cut ${count} pauses`,
        frame: locate(film, {
          source: first.source,
          frame: first.ranges[0]!.in,
        }),
      };
    },
  }),
  defineEdit({
    name: 'cut_part',
    group: 'cut',
    title: 'Cut a part out',
    description:
      'Cuts a part out of the film from one point to another, such as a whole answer or a stretch in which nobody speaks. For a few words use cut_words.',
    schema: partSchema,
    plan: (bench, part) => {
      const { film } = bench;
      const { source, ...range } = findPart(bench, part);

      return {
        edits: [{ type: 'cutRanges', source, ranges: [range] }],
        title: 'Cut a part out',
        frame: locate(film, { source, frame: range.in }),
      };
    },
  }),
  defineEdit({
    name: 'add_clip',
    group: 'cut',
    title: 'Add a part of a recording',
    description:
      'Puts a part of a recording into the main lane, at the end of the film or beside something that is there already. Use it to build a first cut and to add a better take.',
    schema: partSchema.extend(placeShape),
    plan: (bench, { after, before, ...part }) => {
      const { source, ...range } = findPart(bench, part);

      if (findSource(bench.film, source).kind === 'audio') {
        throw new ToolError(`${source} has no picture. Use add_sound.`);
      }

      const { edits, film, index } = openGap(bench, { after, before });

      return {
        edits: [
          ...edits,
          { type: 'addClips', index, clips: [{ source, ...range }] },
        ],
        title: `Add a part of ${findSource(film, source).name}`,
        frame: layoutFilm(film).clips.at(index)?.start ?? Infinity,
      };
    },
  }),
  defineEdit({
    name: 'move_part',
    group: 'cut',
    title: 'Move a part',
    description:
      'Moves a part of the film to another place, for example the strongest sentence to the beginning.',
    schema: partSchema.extend(placeShape),
    plan: (bench, { after, before, ...part }) => {
      const { source, ...range } = findPart(bench, part);
      const cut = isolate(bench.film, source, range);
      const gap = openGap({ ...bench, film: cut.film }, { after, before });

      if (cut.clips.length === 0) {
        throw new ToolError('The film does not show this part.');
      }

      if (gap.edits.some(({ clip }) => cut.clips.includes(clip))) {
        throw new ToolError('A part cannot be moved into itself.');
      }

      const ids = gap.film.clips.map(({ id }) => id);
      const stay = (id: string): boolean => !cut.clips.includes(id);
      const order = [
        ...ids.slice(0, gap.index).filter(stay),
        ...cut.clips,
        ...ids.slice(gap.index).filter(stay),
      ];

      return {
        edits: [...cut.edits, ...gap.edits, ...reorder(ids, order)],
        title: 'Move a part',
        frame: locate(bench.film, { source, frame: range.in }),
      };
    },
  }),
  defineEdit({
    name: 'set_transition',
    group: 'finish',
    title: 'Set a transition',
    description:
      'Sets the transition at a cut, or takes it away with none. A plain cut is right almost everywhere. Use a transition only where the story changes its place, time or subject.',
    schema: z.object({
      before: placeShape.before
        .unwrap()
        .describe('First words after the cut, or the second it lies at.'),
      kind: TRANSITIONS,
      seconds: z
        .number()
        .min(SHORTEST_TRANSITION)
        .max(LONGEST_TRANSITION)
        .default(TRANSITION_SECONDS),
    }),
    plan: (bench, { before, kind, seconds }) => {
      const { film } = bench;
      const { clip, at, frame } = findInFilm(bench, before);
      const distance = at - clip.in;

      if (
        frame === distance ||
        toSeconds(distance, film.rate) > LONGEST_DISTANCE
      ) {
        throw new ToolError(
          'There is no cut right before this moment. A transition needs one.',
        );
      }

      const frames = toFrames(seconds, film.rate);

      return {
        edits: [
          {
            type: 'setJoin',
            clip: clip.id,
            join: kind === 'none' ? undefined : { kind, frames },
          },
        ],
        title:
          kind === 'none' ? 'Take a transition away' : `Transition: ${kind}`,
        frame: frame - distance,
      };
    },
  }),
];

/**
 * splits the film so that a part consists of whole clips
 * @param film film to change
 * @param source source of the part
 * @param range its source frames
 * @returns splits, the film after them, and the clips of the part
 */
function isolate(
  film: Film,
  source: string,
  range: SourceRange,
): { edits: Edit[]; film: Film; clips: string[] } {
  const edits: Edit[] = [];
  let current = film;

  // the end first, as the part before a split keeps its name
  for (const at of [range.out, range.in]) {
    const clip = current.clips.find(
      (candidate) =>
        candidate.source === source && at > candidate.in && at < candidate.out,
    );

    if (!clip) {
      continue;
    }

    const gap = splitAt(current, clip.id, at);

    edits.push(...gap.edits);
    current = gap.film;
  }

  return {
    edits,
    film: current,
    clips: current.clips
      .filter((clip) => clip.source === source)
      .filter((clip) => {
        const middle = (clip.in + clip.out) / 2;

        return middle > range.in && middle < range.out;
      })
      .map(({ id }) => id),
  };
}

/**
 * brings clips into another order
 * @param current clips as they are
 * @param order the same clips as they should be
 * @returns one move for each clip that is not in its place
 */
function reorder(current: string[], order: string[]): Edit[] {
  const edits: Edit[] = [];
  let ids = current;

  for (const [index, clip] of order.entries()) {
    if (ids[index] === clip) {
      continue;
    }

    ids = ids.filter((id) => id !== clip).toSpliced(index, 0, clip);
    edits.push({ type: 'moveClip', clip, index });
  }

  return edits;
}
