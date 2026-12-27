import { describe, expect, it, vi } from 'vitest';

import { think } from '#services';

import { answerAsClaude, fakeServices, THOUGHT_DOLLARS } from './fake-service';

const request = {
  system: 'You are Eddy.',
  tools: [],
  messages: [{ role: 'user' as const, content: 'Hello' }],
};

const options = {
  key: 'secret',
  model: 'claude-opus-5-6',
  effort: 'medium' as const,
  signal: new AbortController().signal,
  onText: vi.fn<(text: string) => void>(),
};

describe('fn:think', () => {
  it('should pass on the answer while it is written, with its price', async () => {
    const requests = await fakeServices(() => ({
      events: answerAsClaude([
        { type: 'thinking', thinking: 'Reading the film' },
        { type: 'text', text: 'One moment.' },
        { type: 'tool_use', id: 'call-1', name: 'read_film', input: { a: 1 } },
      ]),
    }));
    const { thought, dollars } = await think(request, options);

    expect(thought).toMatchObject({
      reason: 'tool_use',
      content: [
        { type: 'thinking', thinking: 'Reading the film' },
        { type: 'text', text: 'One moment.' },
        { type: 'tool_use', name: 'read_film', input: { a: 1 } },
      ],
    });
    expect(dollars).toBeCloseTo(THOUGHT_DOLLARS);
    expect(options.onText).toHaveBeenCalledWith(
      'One moment.',
      expect.anything(),
    );
    expect(requests[0]).toMatchObject({
      path: '/v1/messages',
      body: {
        ...request,
        stream: true,
        model: 'claude-opus-5-6',
        output_config: { effort: 'medium' },
        thinking: { type: 'adaptive', display: 'updates' },
        fallbacks: 'default',
      },
      headers: {
        'authorization': 'Bearer secret',
        'anthropic-beta': expect.stringContaining('server-side-fallback'),
      },
    });
  });

  it('should work out the price when nothing is remembered', async () => {
    const [start, ...rest] = answerAsClaude([]);
    const usage = {
      input_tokens: 1000,
      cache_read_input_tokens: null,
      cache_creation_input_tokens: null,
      output_tokens: 1,
    };
    const message = { ...(start!.message as object), usage };

    await fakeServices(() => ({
      events: [{ type: 'message_start', message }, ...rest],
    }));

    expect((await think(request, options)).dollars).toBeCloseTo(0.009);
  });

  it('should stop when it is told to', async () => {
    const requests = await fakeServices(() => ({
      events: answerAsClaude([{ type: 'text', text: 'Well' }]).slice(0, 3),
      isEndless: true,
    }));
    const controller = new AbortController();
    const outcome = expect(
      think(request, { ...options, signal: controller.signal }),
    ).rejects.toThrow('abort');

    await vi.waitFor(() => {
      expect(requests).toHaveLength(1);
    });
    controller.abort();
    await outcome;
  });
});
