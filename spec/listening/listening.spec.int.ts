import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';

import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';

import {
  askAboutRecording,
  readRecording,
  refineTranscript,
  WordModel,
} from '#listening';
import { makePreview, readFootage, runTool } from '#media';

import { VOICE } from '../global-setup.int';
import {
  answerAsOpenAI,
  ANSWER_DOLLARS,
  fakeServices,
} from '../services/fake-service';

import type { AddressInfo } from 'node:net';

import type { Footage } from '#bridge';
import type { ReadingParams, WordModelFiles } from '#listening';

/** letters the small model of this test knows, by the position of their score */
const LETTERS = {
  '<pad>': 0,
  '|': 1,
  'a': 2,
  'b': 3,
  'c': 4,
  'd': 5,
  'e': 6,
  'f': 7,
};

/** samples the small model takes for one moment */
const MOMENT_SAMPLES = 16;

const rate = { num: 30, den: 1 };
const ffmpeg = 'ffmpeg';
const folder = inject('footage');
const directory = await mkdtemp(join(tmpdir(), 'eddy-listening-'));

/**
 * reads a file and makes its preview files
 * @param path file to read
 * @returns recording that can be listened to
 */
async function open(path: string): Promise<Footage> {
  const footage = await readFootage(path, { ffprobe: 'ffprobe', rate });

  await makePreview(footage, { ffmpeg, directory, rate });

  return footage;
}

const prepare = (footage: Footage, seconds: number): ReadingParams => ({
  footage,
  seconds,
  ffmpeg,
  preview: join(directory, footage.key),
  key: 'secret',
  model: 'gpt-6.3-astra',
  wordModel: { prepare: async () => false, hear: vi.fn() },
  onProgress: vi.fn(),
  onCost: vi.fn(async () => {}),
  onHeard: vi.fn(async () => {}),
});

/**
 * finds the numbers of the parts a request sends
 * @param body request to OpenAI
 * @param body.input messages with sounds and pictures
 * @returns numbers in order
 */
function listParts(body: {
  input: Array<{ content: Array<{ text?: string }> }>;
}): number[] {
  return body.input[0]!.content.map(
    ({ text = '' }) => /^Sound, part (\d+)/.exec(text)?.[1],
  )
    .filter((part) => part !== undefined)
    .map(Number);
}

/**
 * hears "a" in the first half of each sound and "b" in the second
 * @param sound samples of a part
 * @returns scores of four letters for each moment
 */
const hearLetters: ReadingParams['wordModel']['hear'] = async (sound) => {
  const moments = Math.floor(sound.length / 640);
  const scores = Float32Array.from({ length: moments * 4 }, (_, index) =>
    index % 4 === (index < moments * 2 ? 2 : 3) ? 9 : 0,
  );

  return {
    vocabulary: { '<pad>': 0, '|': 1, 'a': 2, 'b': 3 },
    sounds: { scores, moments, signs: { silence: 0, space: 1 } },
  };
};

describe('fn:readRecording', () => {
  let voice: Footage;

  beforeAll(async () => {
    voice = await open(join(folder, 'voice.wav'));
  });

  it('should write down every part and where it is', async () => {
    const requests = await fakeServices(({ body }) => ({
      json: answerAsOpenAI({
        language: 'en',
        parts: listParts(body).map((part) => ({
          part,
          text: part === 1 ? '' : `Part [um] ${part}. `,
        })),
        scenes: [],
      }),
    }));
    const params = { ...prepare(voice, 28), script: 'Part one and part two.' };
    const { words, timing, language } = await readRecording(params);

    expect(requests).toHaveLength(1);
    expect(language).toBe('en');
    expect(timing).toBe('estimated');
    expect(words.map(({ shown }) => shown.trim())).toEqual([
      'Part',
      'um',
      '0.',
      'Part',
      'um',
      '2.',
    ]);
    expect(words[1]!.isFiller).toBe(true);
    expect(words[3]!.start).toBeCloseTo(20, 0);
    expect(words[5]!.end).toBeCloseTo(28, 0);
    expect(params.onCost).toHaveBeenCalledWith(expect.closeTo(ANSWER_DOLLARS));
    expect(JSON.stringify(requests[0]!.body.input)).toContain(
      'Part one and part two.',
    );
    expect(requests[0]!.body.store).toBe(false);
  });

  it('should ask again for a part that was left out', async () => {
    const requests = await fakeServices(({ body }) => ({
      json: answerAsOpenAI({
        language: '',
        parts: listParts(body)
          .slice(0, 2)
          .map((part) => ({ part, text: `Part ${part}. ` })),
        scenes: [],
      }),
    }));
    const { words } = await readRecording(prepare(voice, 28));

    expect(requests.map(({ body }) => listParts(body))).toEqual([
      [0, 1, 2],
      [2],
    ]);
    expect(words).toHaveLength(6);
  });

  it('should fail when a part is left out again', async () => {
    await fakeServices(() => ({
      json: answerAsOpenAI({ language: 'en', parts: [], scenes: [] }),
    }));

    await expect(readRecording(prepare(voice, 28))).rejects.toThrow(
      'did not write down all of voice.wav',
    );
  });

  it('should fail when the model declines', async () => {
    await fakeServices(() => ({ json: answerAsOpenAI() }));

    await expect(readRecording(prepare(voice, 28))).rejects.toThrow(
      'did not want to describe',
    );
  });

  it('should read a long recording in parts and go on where it stopped', async () => {
    const path = join(directory, 'long.wav');

    await runTool(ffmpeg, ['-f', 'lavfi', '-i', `${VOICE}:d=200`, path]);

    const long = await open(path);
    const requests = await fakeServices(({ body }) => ({
      json: answerAsOpenAI({
        language: 'en',
        parts: listParts(body).map((part) => ({ part, text: `Word${part} ` })),
        scenes: [],
      }),
    }));
    const params = prepare(long, 200);
    const whole = await readRecording(params);
    const [batches] = vi.mocked(params.onHeard).mock.lastCall!;

    expect(requests).toHaveLength(2);
    expect(JSON.stringify(requests[1]!.body.input)).toContain(
      'Said just before',
    );
    expect(whole.words).toHaveLength(20);
    expect(params.onProgress).toHaveBeenNthCalledWith(1, 0.45);

    const again = await readRecording({
      ...prepare(long, 200),
      known: batches.slice(0, 1),
    });

    expect(requests).toHaveLength(3);
    expect(again).toEqual(whole);
  });

  it('should look at the picture as well', async () => {
    const footage = await open(join(folder, 'talk.mp4'));
    const requests = await fakeServices(({ body }) => ({
      json: answerAsOpenAI({
        language: '',
        parts: listParts(body).map((part) => ({ part, text: '' })),
        scenes: [
          { start: 12, end: 30, seen: 'A second wall.' },
          { start: -1, end: 12, seen: 'A wall.' },
          { start: 25, end: 26, seen: 'Something after the end.' },
        ],
      }),
    }));
    const { scenes, words } = await readRecording(prepare(footage, 20));
    const content = requests[0]!.body.input[0].content as Array<{
      type: string;
      image_url?: string;
    }>;
    const { image_url: address } = content.find(
      ({ type }) => type === 'input_image',
    )!;
    const sheet = join(directory, 'sheet.jpg');

    await writeFile(sheet, Buffer.from(address!.replace(/^.*,/, ''), 'base64'));

    const { size } = await readFootage(sheet, { ffprobe: 'ffprobe', rate });

    expect(size).toEqual({ width: 1920, height: 1080 });
    expect(words).toEqual([]);
    expect(scenes).toEqual([
      { start: 0, end: 12, seen: 'A wall.' },
      { start: 12, end: 20, seen: 'A second wall.' },
    ]);
  });
});

describe('fn:refineTranscript', () => {
  it('should find the exact time of words later', async () => {
    const voice = await open(join(folder, 'voice.wav'));

    await fakeServices(({ body }) => ({
      json: answerAsOpenAI({
        language: 'en',
        parts: listParts(body).map((part) => ({ part, text: 'a b ' })),
        scenes: [],
      }),
    }));

    const params = prepare(voice, 28);
    const rough = await readRecording(params);
    const exact = await refineTranscript(rough, {
      ...params,
      wordModel: { prepare: async () => true, hear: hearLetters },
    });

    expect(rough.timing).toBe('estimated');
    expect(exact.timing).toBe('exact');
    expect(exact.words.map(({ shown }) => shown)).toEqual(
      rough.words.map(({ shown }) => shown),
    );
    expect(exact.words[3]!.start).toBeCloseTo(14, 0);
    expect(await refineTranscript(rough, params)).toBe(rough);
    // a model that breaks leaves the times as they were
    expect(
      await refineTranscript(rough, {
        ...params,
        wordModel: {
          prepare: async () => true,
          hear: async () => {
            throw new Error('out of memory');
          },
        },
      }),
    ).toEqual(rough);
    // the same as with the model from the beginning
    expect(
      await readRecording({
        ...params,
        wordModel: { prepare: async () => true, hear: hearLetters },
      }),
    ).toEqual(exact);
  });
});

describe('fn:askAboutRecording', () => {
  it('should send only what a recording has', async () => {
    const requests = await fakeServices(() => ({
      json: { ...(answerAsOpenAI('Yes.') as object), usage: undefined },
    }));
    const footage = {
      path: '/none',
      kind: 'audio',
      hasSound: false,
    } as Footage;

    expect(
      await askAboutRecording(
        footage,
        { question: 'Is it there?', span: { start: 0, end: 1 } },
        { key: 'secret', model: 'gpt-6.3-astra', ffmpeg, preview: directory },
      ),
    ).toEqual({ text: 'Yes.', dollars: 0 });
    expect(requests[0]!.body.input[0].content).toHaveLength(1);
  });
});

describe('cl:WordModel', () => {
  let model: Buffer;
  let address: string;
  let isBroken = false;
  const server = createServer((request, response) => {
    if (isBroken) {
      response.writeHead(503).end();
    } else {
      response.end(request.url === '/model' ? model : JSON.stringify(LETTERS));
    }
  });

  beforeAll(async () => {
    model = await readFile(new URL('echo.onnx', import.meta.url));
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.close();
    await rm(directory, { recursive: true, force: true });
  });

  const describeFiles = (version: string, sha256?: string): WordModelFiles => ({
    version,
    model: {
      url: `${address}/model`,
      size: model.length,
      sha256: sha256 ?? createHash('sha256').update(model).digest('hex'),
    },
    vocabulary: { url: `${address}/letters`, size: 50 },
  });

  const createModel = (
    version: string,
    params: Partial<ConstructorParameters<typeof WordModel>[0]> = {},
  ): WordModel =>
    new WordModel({
      directory,
      files: describeFiles(version),
      createWorker: (options) =>
        new Worker(
          new URL('../../src/listening/word-worker.ts', import.meta.url),
          options,
        ),
      ...params,
    });

  it('should download the model once and hear with it', async () => {
    const onProgress = vi.fn<(share: number) => void>();
    const word = createModel('good', { onProgress });
    // the first samples of each moment are its scores
    const sound = Buffer.alloc(MOMENT_SAMPLES * 2 * 2);

    sound.writeInt16LE(16_384, LETTERS.b * 2);
    sound.writeInt16LE(16_384, (MOMENT_SAMPLES + LETTERS.d) * 2);

    expect(await word.prepare()).toBe(true);
    expect(onProgress).toHaveBeenLastCalledWith(1);

    const { sounds, vocabulary } = await word.hear(sound);

    expect(vocabulary).toEqual(LETTERS);
    expect(sounds).toMatchObject({
      moments: 2,
      signs: { silence: 0, space: 1 },
    });
    expect(sounds.scores[LETTERS.b]).toBeCloseTo(10, 3);
    expect(sounds.scores[8 + LETTERS.d]).toBeCloseTo(10, 3);

    await word.close();
    onProgress.mockClear();

    // works again without another download
    await word.hear(sound);

    expect(onProgress).not.toHaveBeenCalled();

    await word.close();
  });

  it('should tell why it cannot hear', async () => {
    const word = createModel('good');

    await expect(word.hear(Buffer.alloc(6))).rejects.toThrow('ape');

    await word.close();
  });

  it('should go on after its thread broke', async () => {
    let isFirst = true;
    const word = createModel('good', {
      createWorker: (options) => {
        const isGood = !isFirst;

        isFirst = false;

        return isGood
          ? new Worker(
              new URL('../../src/listening/word-worker.ts', import.meta.url),
              options,
            )
          : new Worker(
              `require('node:worker_threads').parentPort.on('message', () => { throw new Error('out of memory') })`,
              { eval: true },
            );
      },
    });
    const sound = Buffer.alloc(MOMENT_SAMPLES * 2);

    await expect(word.hear(sound)).rejects.toThrow('out of memory');
    expect((await word.hear(sound)).sounds.moments).toBe(1);

    await word.close();
  });

  it('should work without the internet until it is there', async () => {
    const word = createModel('late');

    isBroken = true;

    expect(await word.prepare()).toBe(false);

    await word.close();
    isBroken = false;

    expect(await word.prepare()).toBe(true);

    await word.close();
  });

  it('should close when it could not start', async () => {
    const word = createModel('closed');

    isBroken = true;

    const hearing = expect(word.hear(Buffer.alloc(0))).rejects.toThrow('503');

    await word.close();
    await hearing;
    isBroken = false;
  });

  it('should refuse a file that is not the model', async () => {
    const word = createModel('wrong', { files: describeFiles('wrong', 'abc') });

    expect(await word.prepare()).toBe(false);
    expect(existsSync(join(directory, 'wrong/model.onnx'))).toBe(false);
  });
});
