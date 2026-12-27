import { z } from 'zod';

import { ToolError } from './workbench';

import type { Edit } from '#film';

import type { Workbench } from './workbench';

/** whether Eddy uses a tool alone, suggests what it would do, or leaves it */
export const permissionSchema = z.enum(['does', 'asks', 'off']);

/** what Eddy may do with a tool */
export type Permission = z.infer<typeof permissionSchema>;

/** part of the work a tool belongs to */
export type ToolGroup = 'cut' | 'finish' | 'look' | 'words';

/** what every tool has */
interface ToolFacts {
  /** name Claude calls it by */
  name: string;
  group: ToolGroup;
  /** what it does, in the words of the person */
  title: string;
  /** what Claude has to know to use it well */
  description: string;
  /** what Eddy may do with it until the person decides */
  permission: Permission;
  schema: z.ZodObject;
}

/** tool that only looks at the film */
export interface LookTool extends ToolFacts {
  kind: 'look';
  /** describes what is done while it runs, such as `Searched for "slots"` */
  describe: (input: unknown) => string;
  look: (bench: Workbench, input: unknown) => Promise<string>;
}

/** change of the film that is planned but not made yet */
export interface Plan {
  edits: Edit[];
  /** what changes, in a few words */
  title: string;
  /** film frame where the change can be seen */
  frame: number;
  /** words before and after, when they are changed */
  before?: string;
  after?: string;
}

/** tool that changes the film */
export interface EditTool extends ToolFacts {
  kind: 'edit';
  plan: (bench: Workbench, input: unknown) => Plan;
}

/** something Eddy can do */
export type Tool = EditTool | LookTool;

/** sentence that every change comes with, as the person reads it on the card */
const reasonSchema = z
  .string()
  .describe(
    'Why this makes the film better, in one short sentence for the person, in their language.',
  );

/**
 * defines a tool that only looks at the film
 * @param tool tool with functions that know its input
 * @returns tool that checks what Claude sends
 */
export function defineLook<S extends z.ZodObject>(
  tool: Omit<LookTool, 'describe' | 'kind' | 'look' | 'permission'> & {
    schema: S;
    describe: (input: z.output<S>) => string;
    look: (bench: Workbench, input: z.output<S>) => Promise<string> | string;
  },
): LookTool {
  const { schema, describe, look } = tool;

  return {
    ...tool,
    kind: 'look',
    permission: 'does',
    describe: (input) => describe(parseInput(schema, input)),
    look: async (bench, input) => look(bench, parseInput(schema, input)),
  };
}

/**
 * defines a tool that changes the film
 * @param tool tool with a function that knows its input
 * @returns tool that checks what Claude sends
 */
export function defineEdit<S extends z.ZodObject>(
  tool: Omit<EditTool, 'kind' | 'permission' | 'plan'> & {
    permission?: Permission;
    schema: S;
    plan: (bench: Workbench, input: z.output<S>) => Plan;
  },
): EditTool {
  const { schema, plan, permission = 'asks' } = tool;

  return {
    ...tool,
    kind: 'edit',
    permission,
    schema: schema.extend({ reason: reasonSchema }),
    plan: (bench, input) => plan(bench, parseInput(schema, input)),
  };
}

/**
 * checks what Claude sent
 * @param schema contract of the input
 * @param input whatever was sent
 * @returns input that fits
 * @throws {ToolError} when it does not, with what is wrong
 */
function parseInput<S extends z.ZodObject>(
  schema: S,
  input: unknown,
): z.output<S> {
  const { success, data, error } = schema.safeParse(input);

  if (!success) {
    throw new ToolError(`The input is wrong. ${z.prettifyError(error)}`);
  }

  return data;
}
