import { z } from 'zod';

import { findTake, layoutFilm } from '#film';

import { defineEdit } from '../tool';
import { ToolError } from '../workbench';

import type { Film, Line } from '#film';

const lineSchema = z.string().describe('Such as line-3.');

/** tools that work on the script, before and after it is recorded */
export const SCRIPT_TOOLS = [
  defineEdit({
    name: 'write_lines',
    group: 'words',
    title: 'Write lines',
    description:
      'Adds lines to the script that the person then records. One line is one thought of one or two sentences, written the way the person speaks.',
    schema: z.object({
      lines: z
        .array(
          z.object({
            heading: z
              .string()
              .optional()
              .describe('Title of the scene, on its first line only.'),
            text: z.string(),
          }),
        )
        .min(1),
      after: lineSchema
        .optional()
        .describe('Line that comes before them, the end without it.'),
    }),
    plan: ({ film }, { lines, after }) => ({
      edits: [
        {
          type: 'addLines',
          lines,
          index: after ? findLine(film, after).index + 1 : film.lines.length,
        },
      ],
      title: lines.length === 1 ? 'Add a line' : `Add ${lines.length} lines`,
      // the last picture, because after it there is only black
      frame: Math.max(0, layoutFilm(film).frames - 1),
      after: lines.map(({ text }) => text).join('\n'),
    }),
  }),
  defineEdit({
    name: 'change_line',
    group: 'words',
    title: 'Change a line',
    description:
      'Writes other words for a line of the script. When the line is recorded already, the person has to record it again.',
    schema: z.object({ line: lineSchema, new_text: z.string() }),
    plan: ({ film }, { line: id, new_text: text }) => {
      const { line, index } = findLine(film, id);

      return {
        edits: [{ type: 'changeLine', line: id, change: { text } }],
        title: `Change line ${index + 1}`,
        frame: findFrame(film, line),
        before: line.text,
        after: text,
      };
    },
  }),
  defineEdit({
    name: 'move_line',
    group: 'words',
    title: 'Move a line',
    description:
      'Moves a line of the script that is not recorded yet. For something that is in the film use move_part.',
    schema: z.object({
      line: lineSchema,
      after: lineSchema
        .optional()
        .describe('Line that comes before it, the beginning without it.'),
    }),
    plan: ({ film }, { line: id, after }) => {
      const { line, index } = findLine(film, id);
      const target = after ? findLine(film, after).index + 1 : 0;

      return {
        edits: [
          {
            type: 'moveLine',
            line: id,
            // positions are counted without the line that moves
            index: target > index ? target - 1 : target,
          },
        ],
        title: `Move line ${index + 1}`,
        frame: findFrame(film, line),
      };
    },
  }),
  defineEdit({
    name: 'remove_line',
    group: 'words',
    title: 'Remove a line',
    description:
      'Removes a line from the script. Its recordings stay in the library.',
    schema: z.object({ line: lineSchema }),
    plan: ({ film }, { line: id }) => {
      const { line, index } = findLine(film, id);

      return {
        edits: [{ type: 'removeLine', line: id }],
        title: `Remove line ${index + 1}`,
        frame: findFrame(film, line),
        before: line.text,
      };
    },
  }),
  defineEdit({
    name: 'choose_take',
    group: 'cut',
    title: 'Choose a take',
    description: 'Puts another recording of a line into the film.',
    schema: z.object({ take: z.string().describe('Such as take-2.') }),
    plan: ({ film }, { take: id }) => {
      const take = film.takes.find((candidate) => candidate.id === id);

      if (!take) {
        throw new ToolError(`There is no ${id}. Read the film again.`);
      }

      const { line, index } = findLine(film, take.line);

      return {
        edits: [{ type: 'chooseTake', take: id }],
        title: `Choose another take of line ${index + 1}`,
        frame: findFrame(film, line),
      };
    },
  }),
];

/**
 * finds a line of the script
 * @param film film to look in
 * @param id line as Claude names it
 * @returns line with its position
 * @throws {ToolError} when there is none
 */
function findLine(film: Film, id: string): { line: Line; index: number } {
  const index = film.lines.findIndex((line) => line.id === id);
  const line = film.lines[index];

  if (!line) {
    throw new ToolError(`There is no ${id}. Read the film again.`);
  }

  return { line, index };
}

/**
 * finds where a line is said
 * @param film film to look in
 * @param line line of the script
 * @returns first frame, or the beginning for a line that is not in the film
 */
function findFrame(film: Film, line: Line): number {
  return (
    layoutFilm(film).clips.find(
      ({ clip }) => findTake(film, clip)?.line === line.id,
    )?.start ?? 0
  );
}
