import { createServer } from 'node:http';

import { onTestFinished, vi } from 'vitest';

import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

/** request as the service received it */
export interface FakeRequest {
  path: string;
  headers: IncomingMessage['headers'];
   
  body: any;
}

/** answer of the service, JSON unless it is written as events */
export interface FakeAnswer {
  status?: number;
  json?: unknown;
  /** events of a stream, sent one after the other */
  events?: Array<{ type: string }>;
  /** keeps the stream open after its events */
  isEndless?: boolean;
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
