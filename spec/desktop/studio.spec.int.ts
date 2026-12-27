import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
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
import { fakeServices } from '../services/fake-service';


import type { StudioParams } from '../../src/desktop/studio';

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
  platform: 'linux',
  chooseFootage: async () => [],
  showFile: async () => {},
  announce: vi.fn<StudioParams['announce']>(),
} satisfies StudioParams;

const studio = createStudio(params);

describe('fn:readConfig', () => {
  it('should fill in everything that is not set', async () => {
    expect(await readConfig(join(directory, 'missing.toml'))).toEqual({
      files: { films: join(homedir(), 'Movies/Eddy') },
      tools: { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' },
      models: {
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

    await studio.preparePreview(source, rate);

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
