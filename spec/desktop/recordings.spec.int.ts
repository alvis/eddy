import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

import { beforeEach, describe, expect, inject, it } from 'vitest';

import { readFootage, runTool } from '#media';

import { RecordingDesk } from '../../src/desktop/recordings';

const footage = inject('footage');
const rate = { num: 30, den: 1 };
const root = await mkdtemp(join(tmpdir(), 'eddy-recordings-'));

/** two seconds in the form the window records them, without a length */
const recorded = join(root, 'recorded.mkv');

await runTool('ffmpeg', [
  '-i',
  join(footage, 'talk.mp4'),
  '-t',
  '2',
  '-c:v',
  'copy',
  '-c:a',
  'pcm_f32le',
  '-live',
  '1',
  recorded,
]);

describe('cl:RecordingDesk', () => {
  let desk: RecordingDesk;
  let directory: string;
  let bytes: Uint8Array;

  beforeEach(async () => {
    desk = new RecordingDesk({ ffmpeg: 'ffmpeg' });
    directory = join(await mkdtemp(join(root, 'film-')), 'Recordings');
    bytes = await readFile(recorded);
  });

  it('should turn the parts of a recording into a file with a length', async () => {
    const id = await desk.start(directory, {
      name: 'Line 1: take 1',
      kind: 'video',
    });

    await desk.write(id, bytes.subarray(0, 5000));

    // what was said is on the disk while the recording goes on
    expect(await readFile(`${id}.part`)).toHaveLength(5000);

    await desk.write(id, bytes.subarray(5000));

    const path = await desk.finish(id);
    const source = await readFootage(path, { ffprobe: 'ffprobe', rate });

    expect(basename(path)).toBe('Line 1 take 1.mov');
    expect(source).toMatchObject({ kind: 'video', hasSound: true });
    expect(source.frames).toBeCloseTo(60, -1);
    expect(await readdir(directory)).toEqual(['Line 1 take 1.mov']);
    await expect(desk.write(id, bytes)).rejects.toThrow(
      'is not being recorded',
    );
  });

  it('should record a voice, and never write over another recording', async () => {
    const recording = { name: 'Voice', kind: 'audio' } as const;
    const first = await desk.start(directory, recording);
    const second = await desk.start(directory, recording);
    const sound = join(root, 'sound.mkv');

    await runTool('ffmpeg', ['-y', '-i', recorded, '-vn', sound]);
    await desk.write(second, await readFile(sound));
    await desk.finish(second);

    expect(basename(first)).toBe('Voice.wav');
    expect(basename(second)).toBe('Voice 2.wav');
    expect(
      await readFootage(second, { ffprobe: 'ffprobe', rate }),
    ).toMatchObject({ kind: 'audio', hasSound: true });
  });

  it('should rescue what was cut off and keep what it cannot read', async () => {
    const running = await desk.start(directory, { name: 'Now', kind: 'video' });

    await writeFile(
      join(directory, 'Lost.mov.part'),
      bytes.subarray(0, Math.floor(bytes.length / 2)),
    );
    await writeFile(join(directory, 'Empty.mov.part'), '');
    await writeFile(join(directory, 'Broken.mov.part'), 'no video');

    const saved = await desk.rescue(directory);
    const { frames } = await readFootage(saved[0]!, {
      ffprobe: 'ffprobe',
      rate,
    });

    expect(saved).toEqual([join(directory, 'Lost.mov')]);
    expect(frames).toBeGreaterThan(10);
    expect(existsSync(`${running}.part`)).toBe(true);
    expect(existsSync(join(directory, 'Broken.mov.part'))).toBe(true);
    expect(existsSync(join(directory, 'Empty.mov.part'))).toBe(false);
  });

  it('should find nothing to rescue in a film without recordings', async () => {
    expect(await desk.rescue(directory)).toEqual([]);
    await mkdir(directory);
    expect(await desk.rescue(directory)).toEqual([]);
  });
});
