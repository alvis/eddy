import { callService, createClaude } from './clients';
import { getCost } from './prices';

import type { Thought, ThoughtRequest } from '#assistant';

import type { CallOptions } from './hear';

/** most tokens of one answer, thoughts included */
const MAX_TOKENS = 32_000;

/** parts of the service that have to be asked for */
const BETAS = [
  'server-side-fallback-2026-07-01',
  'thinking-display-updates-2026-08-18',
];

/** how Claude is called */
export interface ThinkOptions extends CallOptions {
  effort: 'high' | 'low' | 'max' | 'medium' | 'xhigh';
  /** receives the answer while it is written */
  onText: (text: string) => void;
}

/**
 * asks Claude for the next step of a conversation
 * @param request conversation so far, and the tools that may be used
 * @param options how Claude is called
 * @returns answer, which may ask for tools, and its price
 */
export async function think(
  request: ThoughtRequest,
  options: ThinkOptions,
): Promise<{ thought: Thought; dollars: number }> {
  const { key, model, effort, signal, onText } = options;
  const answer = await callService('claude', async () =>
    createClaude(key)
      .beta.messages.stream(
        {
          ...request,
          model,
          max_tokens: MAX_TOKENS,
          output_config: { effort },
          // short notes about the work are told, the thoughts are not
          thinking: { type: 'adaptive', display: 'updates' },
          // the conversation only grows, so most of it is read from the cache
          cache_control: { type: 'ephemeral' },
          // another model takes over when this one declines a harmless request
          fallbacks: 'default',
          betas: BETAS,
        },
        { signal },
      )
      .on('text', onText)
      .finalMessage(),
  );
  const { content, stop_reason: reason, usage } = answer;

  return {
    thought: { content, reason },
    // the model that answered, which may be another one
    dollars: getCost(answer.model, {
      input: usage.input_tokens,
      cached: usage.cache_read_input_tokens ?? 0,
      stored: usage.cache_creation_input_tokens ?? 0,
      output: usage.output_tokens,
    }),
  };
}
