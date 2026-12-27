import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Accounts } from '../../src/desktop/accounts';
import { SpeechService } from '../../src/desktop/speech';
import { SpendingBook } from '../../src/desktop/spending';

import type { AddressInfo, Socket } from 'node:net';

import type { SpeechParams } from '../../src/desktop/speech';

/** text that every web socket server adds to the key of its client */
const PROTOCOL = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const directory = await mkdtemp(join(tmpdir(), 'eddy-speech-'));
const spending = new SpendingBook({
  path: join(directory, 'spending.json'),
  limit: 1,
  onChange: vi.fn(),
});

const DELTA = 'conversation.item.input_audio_transcription.delta';
const COMPLETED = 'conversation.item.input_audio_transcription.completed';

// a tenth of a second at one loudness
const createPart = (loudness: number): Uint8Array => {
  const part = Buffer.alloc(4800);

  for (let at = 0; at < part.length; at += 2) {
    part.writeInt16LE(loudness, at);
  }

  return part;
};

// reads the text frames of a client, which are masked
const readFrames = (bytes: Buffer): string[] => {
  const texts: string[] = [];
  let at = 0;

  while (at + 2 <= bytes.length) {
    const short = bytes[at + 1]! & 0x7f;
    const start = at + 2 + (short === 126 ? 2 : 0);
    const length = short === 126 ? bytes.readUInt16BE(at + 2) : short;
    const mask = bytes.subarray(start, start + 4);
    const content = bytes.subarray(start + 4, start + 4 + length);

    if (bytes[at] === 0x81) {
      texts.push(
        Buffer.from(content.map((byte, i) => byte ^ mask[i % 4]!)).toString(),
      );
    }

    at = start + 4 + length;
  }

  return texts;
};

const writeFrame = (message: object): Buffer => {
  const content = Buffer.from(JSON.stringify(message));

  return Buffer.concat([
    Buffer.from([0x81, 126, content.length >> 8, content.length & 0xff]),
    content,
  ]);
};

describe('cl:SpeechService', () => {
  const onHeard = vi.fn<SpeechParams['onHeard']>();
  let received = Buffer.alloc(0);
  let client: Socket;
  let authorization: string | undefined;
  let server: ReturnType<typeof createServer>;
  let service: SpeechService;

  const readMessages = (): Array<Record<string, unknown>> =>
    readFrames(received).map(
      (text) => JSON.parse(text) as Record<string, unknown>,
    );

  beforeEach(async () => {
    received = Buffer.alloc(0);
    onHeard.mockClear();
    server = createServer((_, response) => {
      response.writeHead(401).end();
    });
    server.on('upgrade', ({ headers }, socket: Socket) => {
      // the protocol wants this one, and nothing here is secret
      // eslint-disable-next-line sonarjs/hashing
      const accept = createHash('sha1')
        .update(`${headers['sec-websocket-key']}${PROTOCOL}`)
        .digest('base64');

      ({ authorization } = headers);
      client = socket;

      if (authorization !== 'Bearer good') {
        socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n');

        return;
      }

      socket.on('data', (bytes: Buffer) => {
        received = Buffer.concat([received, bytes]);
      });
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');

    service = createService('good');
  });

  afterEach(async () => {
    await service.stop();
    server.close();
  });

  const createService = (key: string): SpeechService =>
    new SpeechService({
      model: 'listener',
      wallet: {
        accounts: new Accounts({
          path: join(directory, 'accounts.json'),
          environment: { OPENAI_API_KEY: key },
          vault: { encrypt: vi.fn(), decrypt: vi.fn() },
        }),
        spending,
      },
      onHeard,
      address: `ws://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    });

  it('should tell the service what is read, and pass on what it understands', async () => {
    await service.start({ language: 'zh-Hant', script: '今日開會。' });
    await vi.waitFor(() => {
      expect(readMessages()).toHaveLength(1);
    });

    expect(readMessages()[0]).toMatchObject({
      type: 'session.update',
      session: {
        type: 'transcription',
        audio: {
          input: {
            transcription: {
              model: 'listener',
              languages: ['zh'],
              prompt: '今日開會。',
            },
          },
        },
      },
    });

    for (const event of [
      { type: 'session.updated' },
      { type: DELTA, item_id: 'one', delta: 'Now it' },
      { type: DELTA, item_id: 'one', delta: ' take' },
      { type: DELTA, item_id: 'two', delta: 'Try' },
      { type: COMPLETED, item_id: 'one', transcript: 'Now it takes one.' },
    ]) {
      client.write(writeFrame(event));
    }

    await vi.waitFor(() => {
      expect(onHeard.mock.calls.map(([text]) => text)).toEqual([
        'Now it',
        'Now it take',
        'Now it take Try',
        'Now it takes one. Try',
      ]);
    });
  });

  it('should end a sentence at a pause, but not before the first word', async () => {
    await service.start({ script: '' });

    for (const loudness of [0, 0, 0, 0, 0, 0, 9000, -9000, 0, 0, 0, 0, 0, 0]) {
      service.send(createPart(loudness));
    }

    await vi.waitFor(() => {
      expect(readMessages().map(({ type }) => type)).toEqual([
        'session.update',
        ...Array.from({ length: 13 }, () => 'input_audio_buffer.append'),
        'input_audio_buffer.commit',
        'input_audio_buffer.append',
      ]);
    });
    expect(readMessages()[0]).not.toHaveProperty(
      'session.audio.input.transcription.languages',
    );
    expect(
      Buffer.from(String(readMessages()[7]?.audio), 'base64').readInt16LE(0),
    ).toBe(9000);
  });

  it('should send nothing after it was stopped, and note the price', async () => {
    const before = await spending.read();

    await service.start({ script: 'One.' });
    service.send(createPart(9000));
    await service.stop();
    service.send(createPart(9000));

    const { dollars } = await spending.read();

    // a tenth of a second of a model that costs 1.7 cents a minute
    expect(dollars - before.dollars).toBeCloseTo(0.017 / 600, 7);
  });

  it('should say what to do when the service refuses the key', async () => {
    await expect(createService('bad').start({ script: '' })).rejects.toThrow(
      'OpenAI does not answer',
    );
    expect(authorization).toBe('Bearer bad');
  });
});
