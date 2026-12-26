import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, inject, it } from 'vitest';

import { findSilences } from '#film';
import { makePreview, readFootage, runTool } from '#media';

const footage = inject('footage');
const directory = await mkdtemp(join(tmpdir(), 'eddy-media-'));
const rate = { num: 30, den: 1 };
const config = { ffprobe: 'ffprobe', rate };

const make = async (name: string, args: string[]): Promise<string> => {
  const path = join(directory, name);

  await runTool('ffmpeg', ['-y', ...args, path]);

  return path;
};

describe('fn:readFootage', () => {
  it('should read a video', async () => {
    const path = join(footage, 'talk.mp4');

    expect(await readFootage(path, config)).toEqual({
      key: expect.stringMatching(/^[0-9a-f]{16}$/),
      name: 'talk.mp4',
      path,
      kind: 'video',
      frames: 600,
      size: { width: 320, height: 180 },
      hasSound: true,
    });
  });

  it('should turn the size of a phone video and see its high dynamic range', async () => {
    const flat = await make('flat.mov', [
      '-f',
      'lavfi',
      '-i',
      'color=gray:s=320x180:r=60:d=1',
      '-c:v',
      'libx265',
      '-pix_fmt',
      'yuv420p10le',
      '-color_trc',
      'arib-std-b67',
      '-color_primaries',
      'bt2020',
      '-colorspace',
      'bt2020nc',
    ]);
    const turned = await make('turned.mov', [
      '-display_rotation',
      '90',
      '-i',
      flat,
      '-c',
      'copy',
    ]);

    expect(await readFootage(turned, config)).toMatchObject({
      frames: 30,
      size: { width: 180, height: 320 },
      hasSound: false,
      isHdr: true,
    });

    const source = await readFootage(turned, config);

    await makePreview(source, { ffmpeg: 'ffmpeg', directory, rate });

    // hybrid log gamma gray stays gray after it is mapped down
    const copy = await readFootage(
      join(directory, source.key, 'preview.mp4'),
      config,
    );

    expect(copy).toMatchObject({ size: { width: 180, height: 320 } });
    expect(copy.isHdr).toBeUndefined();
  });

  it('should see a song with a cover as sound', async () => {
    const cover = await make('cover.png', [
      '-f',
      'lavfi',
      '-i',
      'color=red:s=64x64',
      '-frames:v',
      '1',
    ]);
    const song = await make('song.mp3', [
      '-f',
      'lavfi',
      '-i',
      'sine=d=2',
      '-i',
      cover,
      '-map',
      '0',
      '-map',
      '1',
      '-disposition:v',
      'attached_pic',
    ]);

    expect(await readFootage(song, config)).toMatchObject({
      kind: 'audio',
      hasSound: true,
    });
    expect(await readFootage(cover, config)).toMatchObject({
      kind: 'image',
      size: { width: 64, height: 64 },
      hasSound: false,
    });
  });

  it('should refuse a file without picture or sound', async () => {
    const path = join(directory, 'words.srt');

    await writeFile(path, '1\n00:00:00,000 --> 00:00:01,000\nHello\n');

    await expect(readFootage(path, config)).rejects.toThrow('words.srt');
  });
});

describe('fn:makePreview', () => {
  it('should make a copy, a strip of pictures and the levels', async () => {
    const source = await readFootage(join(footage, 'talk.mp4'), config);
    const shares: number[] = [];

    await makePreview(source, {
      ffmpeg: 'ffmpeg',
      directory,
      rate,
      onProgress: (share) => {
        shares.push(share);
      },
    });

    const open = (name: string): string => join(directory, source.key, name);
    const levels = await readFile(open('levels.bin'));

    expect(await readFootage(open('preview.mp4'), config)).toMatchObject({
      frames: 600,
      size: { width: 320, height: 180 },
    });
    // thirty pictures in a row, twenty seconds in one row
    expect(await readFootage(open('strip.jpg'), config)).toMatchObject({
      size: { width: 128 * 30, height: 72 },
    });
    // sound codecs add a few hundredths of a second at the end
    expect(Math.abs(levels.length - 2000)).toBeLessThan(5);
    expect(levels[100]).toBeGreaterThan(200);
    expect(levels[150]).toBe(0);
    expect(shares.at(-1)).toBeGreaterThan(0.9);
  });

  it('should make a copy of a song', async () => {
    const song = await make('voice.wav', [
      '-f',
      'lavfi',
      '-i',
      String.raw`sine=d=2,volume=volume=0:enable=lt(t\,1)`,
    ]);
    const source = await readFootage(song, config);

    await makePreview(source, { ffmpeg: 'ffmpeg', directory, rate });

    const levels = await readFile(join(directory, source.key, 'levels.bin'));

    expect(findSilences(levels)[0]?.start).toBe(0);
    expect(findSilences(levels)[0]?.end).toBeCloseTo(1, 1);
  });

  it('should make one copy of a still picture', async () => {
    const cover = await make('still.png', [
      '-f',
      'lavfi',
      '-i',
      'color=red:s=1000x1500',
      '-frames:v',
      '1',
    ]);
    const source = await readFootage(cover, config);

    await makePreview(source, { ffmpeg: 'ffmpeg', directory, rate });

    // the files are there already, so no tool runs
    await makePreview(source, { ffmpeg: 'no-such-tool', directory, rate });

    expect(
      await readFootage(join(directory, source.key, 'still.jpg'), config),
    ).toMatchObject({ size: { width: 480, height: 720 } });
  });
});

describe('fn:runTool', () => {
  it('should explain why a tool failed', async () => {
    await expect(
      runTool('ffmpeg', ['-i', join(directory, 'missing.mov')]),
    ).rejects.toThrow('No such file');
    await expect(runTool('no-such-tool', [])).rejects.toThrow('ENOENT');
  });
});
