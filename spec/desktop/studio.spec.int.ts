import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, inject, it, vi } from 'vitest';

import { applyEdit, applyEdits } from '#film';

import { Accounts } from '../../src/desktop/accounts';
import {
  getConfigPath,
  getEncoderArgs,
  readConfig,
} from '../../src/desktop/config';
import { respondWithPreview } from '../../src/desktop/media-response';
import { createStudio } from '../../src/desktop/studio';
import { TranscriptStore } from '../../src/desktop/transcripts';
import {
  ANSWER_DOLLARS,
  answerAsOpenAI,
  fakeServices,
} from '../services/fake-service';

import type { StudioParams } from '../../src/desktop/studio';
import type { FakeRequest } from '../services/fake-service';

const footage = inject('footage');
const directory = await mkdtemp(join(tmpdir(), 'eddy-studio-'));
const previews = join(directory, 'previews');
const settings = join(directory, 'eddy.toml');

await writeFile(
  settings,
  `[files]\nfilms = "${join(directory, 'films')}"\n[export]\nencoder = "software"`,
);

const config = await readConfig(settings);
const rate = { num: 30, den: 1 };

const params = {
  config,
  directory,
  previews,
  accounts: new Accounts({
    path: join(directory, 'accounts.json'),
    environment: { OPENAI_API_KEY: 'from outside' },
    vault: {
      encrypt: async (text) => Buffer.from(text),
      decrypt: async (secret) => secret.toString(),
    },
  }),
  wordModel: { prepare: async () => false, hear: vi.fn() },
  platform: 'linux',
  system: {
    allowDevice: async () => true,
    chooseFootage: async () => [],
    chooseScreen: async () => {},
    listScreens: async () => [],
    showFile: async () => {},
  },
  announce: vi.fn<StudioParams['announce']>(),
} satisfies StudioParams;

const studio = createStudio(params);

describe('fn:readConfig', () => {
  it('should fill in everything that is not set', async () => {
    expect(await readConfig(join(directory, 'missing.toml'))).toEqual({
      files: { films: join(homedir(), 'Movies/Eddy') },
      tools: { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' },
      models: {
        prompter: 'gpt-live-transcribe',
        footage: 'gpt-6.3-astra',
        eddy: 'claude-opus-5-6',
        effort: 'medium',
      },
      spending: { monthly: 20 },
      export: { encoder: 'auto', loudness: -14, parallel: 2 },
    });
    expect(config.export.encoder).toBe('software');
  });

  it('should not hide a broken file', async () => {
    const broken = join(directory, 'broken.toml');

    await writeFile(broken, '[files');

    await expect(readConfig(broken)).rejects.toThrow('TOML');
    await expect(readConfig(directory)).rejects.toThrow('EISDIR');
  });
});

describe('fn:getConfigPath', () => {
  it('should name the file in the folder of the app', () => {
    expect(getConfigPath('/eddy')).toBe(join('/eddy', 'eddy.toml'));
  });
});

describe('fn:getEncoderArgs', () => {
  it('should use the chip of a Mac unless told otherwise', () => {
    expect(getEncoderArgs('auto', 'darwin')).toContain('h264_videotoolbox');
    expect(getEncoderArgs('auto', 'linux')).toContain('libx264');
    expect(getEncoderArgs('hardware', 'linux')).toContain('h264_videotoolbox');
    expect(getEncoderArgs('software', 'darwin')).toContain('libx264');
  });
});

describe('fn:createStudio', () => {
  it('should save a film and list it with its length', async () => {
    const { id, film } = await studio.createFilm('Launch: week 1/2');
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);
    const withSource = applyEdit(film, { type: 'addSource', source });
    const cut = applyEdit(withSource, {
      type: 'addClips',
      clips: [{ source: 'source-1', in: 30, out: 75 }],
    });

    await studio.saveFilm(id, cut);

    expect(id).toBe('Launch week 1 2');
    expect(await studio.openFilm(id)).toEqual({ id, film: cut });
    expect(await studio.listFilms()).toEqual([
      {
        id,
        name: 'Launch: week 1/2',
        seconds: 1.5,
        changedAt: expect.any(Number),
        cover: source.key,
      },
    ]);
  });

  it('should keep films with the same name apart', async () => {
    const ids = [
      await studio.createFilm('Same'),
      await studio.createFilm('Same'),
      await studio.createFilm('Same'),
      await studio.createFilm('  '),
    ].map(({ id }) => id);

    expect(ids).toEqual(['Same', 'Same 2', 'Same 3', 'Film']);

    const listed = await studio.listFilms();

    expect(listed.map(({ id }) => id)).toContain('Same 3');
    expect(listed.find(({ id }) => id === 'Same')?.cover).toBeUndefined();
  });

  it('should tell how far a preview and an export are', async () => {
    const { id, film } = await studio.createFilm('Export');
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);
    const small = { ...film, size: { width: 320, height: 180 } };
    const cut = applyEdits(small, [
      { type: 'addSource', source },
      { type: 'addClips', clips: [{ source: 'source-1', in: 0, out: 60 }] },
    ]);

    // importing and listening ask for them at the same time
    await Promise.all([
      studio.preparePreview(source, rate),
      studio.preparePreview(source, rate),
    ]);

    const first = await studio.exportFilm(id, cut);
    const second = await studio.exportFilm(id, cut);

    expect(existsSync(first)).toBe(true);
    expect(second.endsWith('Export 2.mp4')).toBe(true);
    expect(params.announce).toHaveBeenCalledWith('previewProgress', {
      key: source.key,
      share: expect.any(Number),
    });
    expect(params.announce).toHaveBeenCalledWith('exportProgress', {
      share: 1,
    });
  });

  it('should connect a service and let it go', async () => {
    await fakeServices(() => ({ json: { data: [] } }));

    await studio.connectAccount('claude', 'secret');

    expect(await studio.listAccounts()).toEqual([
      { service: 'openai', isConnected: true },
      { service: 'claude', isConnected: true },
    ]);

    await studio.disconnectAccount('claude');

    expect(await studio.listAccounts()).toContainEqual({
      service: 'claude',
      isConnected: false,
    });
    expect(await studio.readSpending()).toEqual({ dollars: 0, limit: 20 });
  });

  it('should keep the recordings of a film in its folder', async () => {
    const { id } = await studio.createFilm('Recorded');
    const recording = await studio.startRecording(id, {
      name: 'Line 1',
      kind: 'video',
    });

    await studio.writeRecording(
      recording,
      await readFile(join(footage, 'talk.mp4')),
    );

    const path = await studio.finishRecording(recording);

    expect(path).toBe(
      join(directory, 'films', 'Recorded', 'Recordings', 'Line 1.mov'),
    );
    expect(existsSync(path)).toBe(true);
    expect(await studio.rescueRecordings(id)).toEqual([]);
  });

  it('should stop an export', async () => {
    const { id, film } = await studio.createFilm('Stopped');
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);
    const cut = applyEdit(applyEdit(film, { type: 'addSource', source }), {
      type: 'addClips',
      clips: [{ source: 'source-1', in: 0, out: 600 }],
    });

    const exporting = studio.exportFilm(id, cut);
    const outcome = expect(exporting).rejects.toThrow('aborted');

    await studio.cancelExport();
    await outcome;
  });
});

describe('fn:createStudio, listening', () => {
  it('should tell the window which words were understood', async () => {
    // answers the first message with a word
    class Service extends EventTarget {
      public static readonly OPEN = 1;
      public readonly readyState = Service.OPEN;

      constructor() {
        super();
        setTimeout(() => this.dispatchEvent(new Event('open')), 0);
      }

      public send(): void {
        const data = JSON.stringify({
          type: 'conversation.item.input_audio_transcription.delta',
          item_id: 'item-1',
          delta: 'Now',
        });

        this.dispatchEvent(new MessageEvent('message', { data }));
      }

      public close(): void {
        this.dispatchEvent(new Event('close'));
      }
    }

    vi.stubGlobal('WebSocket', Service);
    await studio.startListening({ script: 'Now it takes one.' });

    expect(params.announce).toHaveBeenCalledWith('heard', { text: 'Now' });

    await studio.stopListening();
    vi.unstubAllGlobals();
  });

  it('should not listen once the month is paid up', async () => {
    const poor = createStudio({
      ...params,
      config: { ...config, spending: { monthly: 0 } },
    });

    await expect(poor.startListening({ script: 'One.' })).rejects.toThrow(
      'month',
    );
    await expect(studio.sendSound(new Uint8Array(2))).resolves.toBeUndefined();
    await expect(studio.stopListening()).resolves.toBeUndefined();
  });
});

describe('footage reader', () => {
  const listContent = (
    requests: FakeRequest[],
  ): Array<{ type: string; text?: string }> =>
    requests[0]!.body.input[0].content;

  const words = 'A little test. ';
  const answer = {
    language: 'en',
    parts: [0, 1, 2].map((part) => ({ part, text: part === 0 ? words : '' })),
    scenes: [],
  };

  it('should write down a recording once, and count its price', async () => {
    const requests = await fakeServices(() => ({
      json: answerAsOpenAI(answer),
    }));
    const source = await studio.readFootage(join(footage, 'voice.wav'), rate);

    expect(await studio.openTranscript(source.key)).toBeUndefined();

    const transcript = await studio.transcribe(source, { rate, script: '' });

    expect(transcript.timing).toBe('estimated');
    expect(transcript.words.map(({ shown }) => shown).join('')).toBe(words);
    expect(await studio.openTranscript(source.key)).toEqual(transcript);
    expect(await studio.readSpending()).toMatchObject({
      dollars: ANSWER_DOLLARS,
    });
    expect(params.announce).toHaveBeenCalledWith('transcribeProgress', {
      key: source.key,
      share: 0.9,
    });

    // only the time of the words is looked for again
    const again = await studio.transcribe(source, { rate, script: '' });

    expect(again).toEqual(transcript);
    expect(requests).toHaveLength(1);
  });

  it('should look at a picture', async () => {
    const seen = [{ start: 0, end: 1, seen: 'A white wall.' }];
    const requests = await fakeServices(() => ({
      json: answerAsOpenAI({ language: '', parts: [], scenes: seen }),
    }));
    const source = await studio.readFootage(join(footage, 'still.png'), rate);
    const transcript = await studio.transcribe(source, { rate, script: '' });

    expect(transcript).toEqual({
      version: 1,
      timing: 'exact',
      words: [],
      scenes: seen,
    });
    expect(listContent(requests).map(({ type }) => type)).toEqual([
      'input_text',
      'input_image',
    ]);
    // there is no time to look for in a picture
    expect(await studio.transcribe(source, { rate, script: '' })).toEqual(
      transcript,
    );
    expect(requests).toHaveLength(1);
  });

  it('should stop and keep what was paid for', async () => {
    const requests = await fakeServices(() => ({ isEndless: true }));
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);
    const reading = studio.transcribe(source, { rate, script: '' });
    const outcome = expect(reading).rejects.toThrow('abort');

    await vi.waitFor(() => {
      expect(requests).toHaveLength(1);
    });
    await studio.cancelTranscribe(source.key);
    await studio.cancelTranscribe('unknown');
    await outcome;
  });

  it('should ask about a part of a recording', async () => {
    const requests = await fakeServices(() => ({
      json: answerAsOpenAI('It is white.'),
    }));
    const before = await studio.readSpending();
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);

    expect(
      await studio.askAboutFootage(source, {
        question: 'Which color is it?',
        start: 2,
        end: 5,
      }),
    ).toBe('It is white.');
    expect(listContent(requests).at(-1)?.text).toBe(
      'Question: Which color is it?',
    );

    const after = await studio.readSpending();

    expect(after.dollars - before.dollars).toBeCloseTo(ANSWER_DOLLARS);
  });

  it('should ask nothing once the month is paid up', async () => {
    const poor = createStudio({
      ...params,
      config: { ...config, spending: { monthly: 0 } },
    });
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);

    await expect(poor.transcribe(source, { rate, script: '' })).rejects.toThrow(
      'month',
    );
  });
});

describe('cl:TranscriptStore', () => {
  it('should keep what was heard until all of it is there', async () => {
    const store = new TranscriptStore(join(directory, 'transcripts'));
    const key = '1111222233334444';
    const batches = [{ language: 'en', texts: { 0: 'Hello.' }, scenes: [] }];

    await store.saveDraft(key, batches);

    expect(await store.open(key)).toBeUndefined();
    expect(await store.openDraft(key)).toEqual(batches);

    await store.save(key, {
      version: 1,
      timing: 'exact',
      words: [],
      scenes: [],
    });

    expect(await store.openDraft(key)).toBeUndefined();
  });

  it('should only open files that belong to footage', async () => {
    const store = new TranscriptStore(join(directory, 'transcripts'));

    await expect(store.open('../accounts')).rejects.toThrow('fingerprint');
  });
});

describe('fn:respondWithPreview', () => {
  const request = (path: string, range?: string): Request =>
    new Request(`eddy-media://preview/${path}`, {
      headers: range ? { range } : {},
    });

  it('should send a file, or the part that is asked for', async () => {
    const source = await studio.readFootage(join(footage, 'talk.mp4'), rate);

    await studio.preparePreview(source, rate);

    const levels = `${source.key}/levels.bin`;
    const whole = respondWithPreview(request(levels), previews);
    const bytes = await whole.arrayBuffer();
    const part = respondWithPreview(request(levels, 'bytes=10-19'), previews);
    const rest = respondWithPreview(request(levels, 'bytes=10-'), previews);

    expect(whole.status).toBe(200);
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(
      `bytes 10-19/${bytes.byteLength}`,
    );
    expect(await part.arrayBuffer()).toEqual(bytes.slice(10, 20));
    expect((await rest.arrayBuffer()).byteLength).toBe(bytes.byteLength - 10);
  });

  it.each([
    '1111222233334444/levels.bin',
    '1111222233334444/film.json',
    'films/levels.bin',
    '',
  ])('should not find %s', (path) => {
    expect(respondWithPreview(request(path), previews).status).toBe(404);
  });
});
