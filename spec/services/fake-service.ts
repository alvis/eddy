import { createServer } from 'node:http';

import { onTestFinished, vi } from 'vitest';

import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

/** request as the service received it */
export interface FakeRequest {
  path: string;
  headers: IncomingMessage['headers'];
  // each service has a body of its own
  body: any;
}

/** piece of news in a stream */
export interface ServiceEvent {
  type: string;
  [name: string]: unknown;
}

/** answer of the service, JSON unless it is written as events */
export interface FakeAnswer {
  status?: number;
  json?: unknown;
  /** events of a stream, sent one after the other */
  events?: ServiceEvent[];
  /** keeps the stream open after its events */
  isEndless?: boolean;
}

/** tokens that every answer of OpenAI is said to have used */
const USAGE = {
  input_tokens: 10_000,
  input_tokens_details: { cached_tokens: 2000, cache_write_tokens: 0 },
  output_tokens: 1000,
  output_tokens_details: { reasoning_tokens: 0 },
  total_tokens: 11_000,
};

/** price of such an answer of Astra in dollars */
export const ANSWER_DOLLARS = 0.1048;

/**
 * writes an answer the way OpenAI does
 * @param content text or a value that is sent as JSON, nothing when the model declines
 * @returns body of the answer
 */
export function answerAsOpenAI(content?: unknown): unknown {
  const text = typeof content === 'string' ? content : JSON.stringify(content);

  return {
    id: 'answer',
    object: 'response',
    status: 'completed',
    usage: USAGE,
    output: [
      {
        type: 'message',
        role: 'assistant',
        content: [
          content === undefined
            ? { type: 'refusal', refusal: 'I would rather not.' }
            : { type: 'output_text', text, annotations: [] },
        ],
      },
    ],
  };
}

/** price of an answer of Claude below, in dollars */
export const THOUGHT_DOLLARS = 0.017;

/** part of an answer of Claude */
type ThoughtBlock =
  | { type: 'fallback' }
  | { type: 'text'; text: string }
  | { type: 'thinking'; thinking: string }
  | { type: 'tool_use'; id: string; name: string; input: object };

/**
 * writes an answer the way Claude streams it
 * @param blocks what Claude says and which tools it asks for
 * @param reason why the answer ends
 * @returns events of the stream
 */
export function answerAsClaude(
  blocks: ThoughtBlock[],
  reason = blocks.some(({ type }) => type === 'tool_use')
    ? 'tool_use'
    : 'end_turn',
): ServiceEvent[] {
  const message = {
    id: 'answer',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage: {
      input_tokens: 500,
      cache_read_input_tokens: 25_000,
      cache_creation_input_tokens: 1000,
      output_tokens: 1,
    },
  };

  return [
    { type: 'message_start', message },
    ...blocks.flatMap((block, index) => writeBlock(block, index)),
    {
      type: 'message_delta',
      delta: { stop_reason: reason, stop_sequence: null },
      usage: { output_tokens: 250 },
    },
    { type: 'message_stop' },
  ];
}

/**
 * writes one part of an answer
 * @param block part to write
 * @param index its place in the answer
 * @returns events that build it
 */
function writeBlock(block: ThoughtBlock, index: number): ServiceEvent[] {
  const { start, delta } = {
    fallback: () => ({ start: block, delta: undefined }),
    text: ({ text }: { text: string }) => ({
      start: { type: 'text', text: '' },
      delta: { type: 'text_delta', text },
    }),
    thinking: ({ thinking }: { thinking: string }) => ({
      start: { type: 'thinking', thinking: '', signature: '' },
      delta: { type: 'thinking_delta', thinking },
    }),
    tool_use: ({ input, ...tool }: { input: object }) => ({
      start: { ...tool, input: {} },
      delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) },
    }),
  }[block.type](block as never);

  return [
    { type: 'content_block_start', index, content_block: start },
    ...(delta ? [{ type: 'content_block_delta', index, delta }] : []),
    { type: 'content_block_stop', index },
  ];
}

/**
 * runs a server on this computer in place of Claude and OpenAI until the test ends
 * @param answer decides what a request gets
 * @returns requests so far
 */
export async function fakeServices(
  answer: (request: FakeRequest, count: number) => FakeAnswer,
): Promise<FakeRequest[]> {
  const requests: FakeRequest[] = [];
  const server = createServer((request, response) => {
    let text = '';

    request.on('data', (chunk: Buffer) => {
      text += chunk.toString();
    });
    request.on('end', () => {
      const received = {
        path: request.url!,
        headers: request.headers,
        body: text ? (JSON.parse(text) as unknown) : undefined,
      };

      requests.push(received);

      const {
        status = 200,
        json,
        events,
        isEndless,
      } = answer(received, requests.length);

      response.writeHead(status, {
        'content-type': events ? 'text/event-stream' : 'application/json',
        // the clients would wait and ask again
        'x-should-retry': 'false',
      });
      events?.forEach((event) => {
        response.write(
          `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
        );
      });

      if (!isEndless) {
        response.end(events ? undefined : JSON.stringify(json));
      }
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address() as AddressInfo;

  vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${port}`);
  vi.stubEnv('OPENAI_BASE_URL', `http://127.0.0.1:${port}/v1`);

  onTestFinished(() => {
    vi.unstubAllEnvs();
    server.closeAllConnections();
    server.close();
  });

  return requests;
}
