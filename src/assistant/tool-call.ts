import { applyEdits, layoutFilm } from '#film';

import { changeLastEntry } from './talk';
import { TOOLS } from './tools';
import { ToolError, writeTime } from './workbench';

import type {
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from '@anthropic-ai/sdk/resources/beta/messages';

import type { Edit } from '#film';

import type { Suggestion, Talk, TalkStep } from './talk';
import type { EditTool, LookTool, Permission, Plan, Tool } from './tool';
import type { Workbench } from './workbench';

/** film and conversation Eddy works with, which may change while it works */
export interface Desk {
  getTalk: () => Talk;
  setTalk: (talk: Talk) => void;
  getBench: () => Workbench;
  getPermission: (tool: Tool) => Permission;
  /** changes the film as one step of Eddy */
  edit: (edits: Edit[], label: string) => void;
  /** tells when the person presses Stop */
  signal: AbortSignal;
}

/**
 * works out what a suggestion would change in the film as it is now
 * @param bench film with its transcripts
 * @param suggestion suggestion to plan
 * @returns edits with their place in the film
 * @throws {ToolError} when the film has changed too much for it
 */
export function planSuggestion(
  bench: Workbench,
  suggestion: Pick<Suggestion, 'input' | 'tool'>,
): Plan {
  const tool = TOOLS.find(({ name }) => name === suggestion.tool);

  if (tool?.kind !== 'edit') {
    throw new ToolError('This version of Eddy cannot do that any more.');
  }

  const plan = tool.plan(bench, suggestion.input);

  if (applyEdits(bench.film, plan.edits) === bench.film) {
    throw new ToolError(
      'Nothing would change. The layer may be locked by the person.',
    );
  }

  return plan;
}

/**
 * does what Claude asks for
 * @param desk film and conversation
 * @param block tool with its input
 * @returns result for Claude, also when it fails
 */
export async function answerToolCall(
  desk: Desk,
  block: BetaToolUseBlock,
): Promise<BetaToolResultBlockParam> {
  try {
    return {
      type: 'tool_result',
      tool_use_id: block.id,
      content: await run(desk, block),
    };
  } catch (error) {
    return {
      type: 'tool_result',
      tool_use_id: block.id,
      is_error: true,
      content: (error as Error).message,
    };
  }
}

/**
 * finds a tool and uses it as far as the person allows
 * @param desk film and conversation
 * @param block tool with its input
 * @returns text for Claude
 * @throws {ToolError} when it cannot be used
 */
async function run(desk: Desk, block: BetaToolUseBlock): Promise<string> {
  const tool = TOOLS.find(({ name }) => name === block.name);

  if (desk.signal.aborted) {
    throw new ToolError('The person pressed Stop before this was done.');
  }

  if (!tool) {
    throw new ToolError(`There is no tool ${block.name}.`);
  }

  if (desk.getPermission(tool) === 'off') {
    throw new ToolError('The person switched this tool off.');
  }

  return tool.kind === 'look'
    ? look(desk, tool, block.input)
    : change(desk, tool, block.input);
}

/**
 * looks at the film
 * @param desk film and conversation
 * @param tool tool to use
 * @param input what Claude sent
 * @returns what was found
 */
async function look(
  desk: Desk,
  tool: LookTool,
  input: unknown,
): Promise<string> {
  const step: TalkStep = { label: tool.describe(input), state: 'running' };
  const finish = (state: TalkStep['state']): void => {
    desk.setTalk(
      changeLastEntry(desk.getTalk(), ({ steps }) => ({
        steps: steps.map((other) =>
          other === step ? { ...step, state } : other,
        ),
      })),
    );
  };

  addStep(desk, step);

  try {
    const found = await tool.look(desk.getBench(), input);

    finish('done');

    return found;
  } catch (error) {
    finish('failed');

    throw error;
  }
}

/**
 * changes the film, or suggests to do it
 * @param desk film and conversation
 * @param tool tool to use
 * @param input what Claude sent
 * @returns what became of it
 * @throws {ToolError} when the same thing waits for the person already
 */
function change(desk: Desk, tool: EditTool, input: unknown): string {
  const bench = desk.getBench();
  const { edits, title, before, after } = planSuggestion(bench, {
    tool: tool.name,
    input,
  });

  if (desk.getPermission(tool) === 'does') {
    desk.edit(edits, title);
    addStep(desk, { label: title, state: 'done' });

    const { film } = desk.getBench();

    return `Done: ${title}. The film is ${writeTime(layoutFilm(film).frames, film)} long now.`;
  }

  const talk = desk.getTalk();
  const suggestions = talk.entries.flatMap((entry) => entry.suggestions);
  const { reason, ...rest } = input as { reason: string };
  const isKnown = suggestions.some((other) => {
    const { reason: _, ...known } = other.input as { reason: string };

    return (
      other.state === 'waiting' &&
      other.tool === tool.name &&
      JSON.stringify(known) === JSON.stringify(rest)
    );
  });

  if (isKnown) {
    throw new ToolError('This suggestion waits for the person already.');
  }

  const number = suggestions.length + 1;
  const suggestion: Suggestion = {
    id: `suggestion-${number}`,
    number,
    title,
    reason,
    tool: tool.name,
    input,
    before,
    after,
    state: 'waiting',
  };

  desk.setTalk(
    changeLastEntry(talk, (entry) => ({
      suggestions: [...entry.suggestions, suggestion],
    })),
  );

  return `Suggested: ${title}. It waits for the person and is not part of the film yet.`;
}

/**
 * shows the person what Eddy does
 * @param desk conversation it belongs to
 * @param step what is done
 */
function addStep(desk: Desk, step: TalkStep): void {
  desk.setTalk(
    changeLastEntry(desk.getTalk(), ({ steps }) => ({
      steps: [...steps, step],
    })),
  );
}
