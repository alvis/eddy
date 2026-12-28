import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, inject, it } from 'vitest';

import { applyEdit, applyEdits, createFilm, layoutFilm, viewFilm } from '#film';
import { runTool } from '#media';
import { exportFilm } from '#render';

import type { Film, SourceRange } from '#film';

const WIDTH = 320;
const HEIGHT = 180;
const COLUMN = 32;
const SAMPLE_RATE = 48_000;

/** marks pictures as hybrid log gamma, the way a phone does */
const HLG =
  'setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc';

const footage = inject('footage');
const output = await mkdtemp(join(tmpdir(), 'eddy-test-'));

const config = {
  ffmpeg: 'ffmpeg',
  encoder: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12'],
  loudness: -14,
  parallel: 2,
};

const createTestFilm = (ranges: SourceRange[]): Film =>
  applyEdits(createFilm('Test', { size: { width: WIDTH, height: HEIGHT } }), [
    ...[
      { name: 'talk.mp4', frames: 600 },
      { name: 'screen.mp4', frames: 300 },
    ].map(({ name, frames }) => ({
      type: 'addSource' as const,
      source: {
        key: name,
        name,
        path: join(footage, name),
        kind: 'video' as const,
        frames,
        size: { width: WIDTH, height: HEIGHT },
        hasSound: true,
      },
    })),
    {
      type: 'addClips',
      clips: ranges.map((range) => ({ source: 'source-1', ...range })),
    },
  ]);

const readFrames = async (path: string): Promise<Buffer[]> => {
  const { stdout } = await runTool('ffmpeg', [
    '-i',
    path,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    '-',
  ]);
  const size = WIDTH * HEIGHT;

  return Array.from({ length: stdout.length / size }, (_, index) =>
    stdout.subarray(index * size, (index + 1) * size),
  );
};

const readLevel = (frame: Buffer, x: number, y: number): number =>
  frame[y * WIDTH + x]!;

// reads the number that the footage writes into every frame
const readCode = (frame: Buffer): number =>
  Array.from({ length: WIDTH / COLUMN }, (_, bit) =>
    readLevel(frame, bit * COLUMN + COLUMN / 2, 60) > 125 ? 2 ** bit : 0,
  ).reduce((sum, value) => sum + value, 0);

const readSound = async (path: string): Promise<Float32Array> => {
  const { stdout } = await runTool('ffmpeg', [
    '-i',
    path,
    '-f',
    'f32le',
    '-ac',
    '1',
    '-ar',
    String(SAMPLE_RATE),
    '-',
  ]);

  return new Float32Array(
    stdout.buffer.slice(
      stdout.byteOffset,
      stdout.byteOffset + stdout.byteLength,
    ),
  );
};

// finds where sounds begin after at least a tenth of a second of silence
const findBeeps = (sound: Float32Array): number[] => {
  const beeps: number[] = [];
  let last = -Infinity;

  for (const [index, value] of sound.entries()) {
    const isLoud = Math.abs(value) > 0.05;

    if (isLoud && index > last + SAMPLE_RATE / 10) {
      beeps.push(index / SAMPLE_RATE);
    }

    last = isLoud ? index : last;
  }

  return beeps;
};

describe('fn:exportFilm', () => {
  it('should show exactly the frames the film asks for, across parts', async () => {
    const ranges = Array.from({ length: 15 }, (_, index) => ({
      in: 580 - index * 37,
      out: 580 - index * 37 + 11 + index,
    }));
    const film = createTestFilm(ranges);
    const layout = layoutFilm(film);
    const target = join(output, 'cuts.mp4');
    const shares: number[] = [];

    await exportFilm(film, target, {
      ...config,
      onProgress: (share) => {
        shares.push(share);
      },
    });

    const codes = (await readFrames(target)).map((frame) => readCode(frame));

    expect(codes).toEqual(
      Array.from(
        { length: layout.frames },
        (_, frame) => viewFilm(film, layout, frame).shot?.sourceFrame,
      ),
    );
    expect(shares.at(-1)).toBe(1);
  });

  it('should keep the sound in step with the picture', async () => {
    // each clip begins a tenth of a second before a beep
    const film = createTestFilm([
      { in: 297, out: 320 },
      { in: 57, out: 80 },
      { in: 477, out: 500 },
      { in: 117, out: 140 },
    ]);
    const target = join(output, 'sync.mp4');

    await exportFilm(film, target, config);

    const beeps = findBeeps(await readSound(target));

    expect(beeps).toHaveLength(4);
    beeps.forEach((beep, index) => {
      expect(Math.abs(beep - (index * 23 + 3) / 30)).toBeLessThan(0.005);
    });
  });

  it('should run a transition around the cut without changing the length', async () => {
    const film = applyEdit(
      createTestFilm([
        { in: 0, out: 40 },
        { in: 200, out: 240 },
      ]),
      { type: 'setJoin', clip: 'clip-2', join: { kind: 'push', frames: 10 } },
    );
    const target = join(output, 'join.mp4');

    await exportFilm(film, target, config);

    const frames = await readFrames(target);

    expect(frames).toHaveLength(80);
    expect(readCode(frames[34]!)).toBe(34);
    expect(readCode(frames[45]!)).toBe(205);
    // half way, the arriving picture fills the right half
    expect(readCode(frames[40]!)).not.toBe(200);
  });

  it('should lay screens over the face and the face over the screen', async () => {
    const piece = {
      track: 'screen-1',
      source: 'source-2',
      clip: 'clip-1',
      length: 20,
    };
    const film = applyEdits(createTestFilm([{ in: 100, out: 200 }]), [
      { type: 'addPiece', piece: { ...piece, at: 110, in: 50 } },
      {
        type: 'addPiece',
        piece: { ...piece, at: 140, in: 80, place: 'bubble' },
      },
      { type: 'addPiece', piece: { ...piece, at: 170, in: 0, place: 'left' } },
    ]);
    const target = join(output, 'screens.mp4');

    await exportFilm(film, target, config);

    const frames = await readFrames(target);
    const isNear = (level: number, expected: number): boolean =>
      Math.abs(level - expected) < 12;

    expect([9, 10, 29, 30].map((frame) => readCode(frames[frame]!))).toEqual([
      109, 50, 69, 130,
    ]);
    // the circle at the lower right holds the face, its corner the screen
    expect(isNear(readLevel(frames[50]!, 279, 160), 60)).toBe(true);
    expect(isNear(readLevel(frames[50]!, 248, 169), 180)).toBe(true);
    // the screen fills the left half and the face the right half
    expect(isNear(readLevel(frames[80]!, 80, 150), 180)).toBe(true);
    expect(isNear(readLevel(frames[80]!, 240, 150), 60)).toBe(true);
  });

  it('should move closer to the part a zoom points at', async () => {
    const film = applyEdit(createTestFilm([{ in: 0, out: 90 }]), {
      type: 'addZoom',
      zoom: { clip: 'clip-1', at: 20, length: 60, scale: 3, x: 0.5, y: 1 },
    });
    const target = join(output, 'zoom.mp4');

    await exportFilm(film, target, config);

    const frames = await readFrames(target);

    expect(readCode(frames[19]!)).toBe(19);
    // the lower third is the plain gray part of the footage
    expect(readLevel(frames[50]!, 160, 10)).toBeLessThan(75);
    expect(readLevel(frames[50]!, 10, 60)).toBeLessThan(75);
    expect(readCode(frames[80]!)).toBe(80);
  });

  it('should mix a sound layer in, at its place and level', async () => {
    const film = applyEdits(createTestFilm([{ in: 0, out: 90 }]), [
      { type: 'changeTrack', track: 'voice', change: { isMuted: true } },
      {
        type: 'addPiece',
        piece: {
          track: 'music-1',
          source: 'source-2',
          clip: 'clip-1',
          at: 15,
          length: 60,
          in: 0,
          gain: -6,
          fadeOut: 40,
        },
      },
    ]);
    const target = join(output, 'music.mp4');

    await exportFilm(film, target, config);

    const sound = await readSound(target);
    const beeps = findBeeps(sound);
    const peak = (start: number): number =>
      Math.max(
        ...sound
          .slice(start * SAMPLE_RATE, (start + 0.03) * SAMPLE_RATE)
          .map((value) => Math.abs(value)),
      );

    expect(beeps[0]).toBeCloseTo(0.5, 2);
    expect(beeps[1]).toBeCloseTo(1.5, 2);
    // three quarters of the fade are left at the second beep
    expect(peak(1.5) / peak(0.5)).toBeCloseTo(0.75, 1);
  });

  it('should show black while a voice without a picture is heard', async () => {
    const film = applyEdits(createTestFilm([{ in: 0, out: 30 }]), [
      {
        type: 'addSource',
        source: {
          key: 'voice',
          name: 'voice.mp4',
          path: join(footage, 'talk.mp4'),
          kind: 'audio',
          frames: 600,
          hasSound: true,
        },
      },
      { type: 'addClips', clips: [{ source: 'source-3', in: 45, out: 75 }] },
      {
        type: 'setJoin',
        clip: 'clip-2',
        join: { kind: 'dissolve', frames: 10 },
      },
    ]);
    const target = join(output, 'voice.mp4');

    await exportFilm(film, target, config);

    const frames = await readFrames(target);

    expect(frames).toHaveLength(60);
    expect(readCode(frames[20]!)).toBe(20);
    expect(Math.max(...frames[40]!)).toBeLessThan(20);
    // the voice says something half a second after it began
    expect(findBeeps(await readSound(target)).at(-1)).toBeCloseTo(1.5, 1);
  });

  it('should export a film without any sound', async () => {
    const film = applyEdit(createTestFilm([{ in: 0, out: 30 }]), {
      type: 'changeTrack',
      track: 'voice',
      change: { isMuted: true },
    });
    const target = join(output, 'silent.mp4');

    await exportFilm(film, target, config);

    expect(findBeeps(await readSound(target))).toEqual([]);
  });

  it('should show a still picture without a face or a voice below it', async () => {
    const target = join(output, 'still.mp4');
    const film = applyEdits(createTestFilm([{ in: 0, out: 30 }]), [
      {
        type: 'addSource',
        source: {
          key: 'still',
          name: 'still.png',
          path: join(footage, 'still.png'),
          kind: 'image',
          hasSound: false,
        },
      },
      {
        type: 'addClips',
        clips: [{ source: 'source-3', in: 0, out: 15 }],
      },
      {
        type: 'addPiece',
        piece: {
          track: 'screen-1',
          source: 'source-3',
          clip: 'clip-1',
          at: 10,
          in: 0,
          length: 10,
        },
      },
      { type: 'changeTrack', track: 'face', change: { isHidden: true } },
    ]);

    await exportFilm(film, target, config);

    const levels = (await readFrames(target)).map((frame) =>
      readLevel(frame, 160, 90) > 125 ? 'white' : 'black',
    );
    const beeps = findBeeps(await readSound(target));

    // black without the face, and white where the picture lies over it
    expect(levels).toEqual(
      Array.from({ length: 45 }, (_, frame) =>
        frame >= 10 && frame < 20 ? 'white' : 'black',
      ),
    );
    expect(beeps).toEqual([expect.closeTo(0, 1)]);
  });

  it('should map a high dynamic range down, over a sound without fades', async () => {
    const target = join(output, 'range.mp4');
    const path = join(output, 'range.mov');

    await runTool('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=gray:s=${WIDTH}x${HEIGHT}:r=30:d=1,${HLG}`,
      '-c:v',
      'libx265',
      '-pix_fmt',
      'yuv420p10le',
      path,
    ]);

    const film = applyEdits(
      createFilm('Range', { size: { width: WIDTH, height: HEIGHT } }),
      [
        {
          type: 'addSource',
          source: {
            key: 'range',
            name: 'range.mov',
            path,
            kind: 'video',
            frames: 30,
            isHdr: true,
            hasSound: false,
          },
        },
        {
          type: 'addSource',
          source: {
            key: 'tone',
            name: 'tone.wav',
            path: join(footage, 'tone.wav'),
            kind: 'audio',
            frames: 90,
            hasSound: true,
          },
        },
        { type: 'addClips', clips: [{ source: 'source-1', in: 0, out: 30 }] },
        {
          type: 'addPiece',
          piece: {
            track: 'music-1',
            source: 'source-2',
            clip: 'clip-1',
            at: 0,
            in: 0,
            length: 30,
          },
        },
      ],
    );

    await exportFilm(film, target, config);

    const frames = await readFrames(target);

    expect(frames).toHaveLength(30);
    // gray stays gray, and is written for screens without the range
    expect(readLevel(frames[15]!, 160, 90)).toBeGreaterThan(90);
    expect(readLevel(frames[15]!, 160, 90)).toBeLessThan(165);
    expect(findBeeps(await readSound(target))).toEqual([expect.closeTo(0, 1)]);
  });

  it('should fade a sound in and out', async () => {
    const target = join(output, 'fades.mp4');
    const film = applyEdits(createTestFilm([{ in: 0, out: 90 }]), [
      { type: 'changeTrack', track: 'voice', change: { isMuted: true } },
      {
        type: 'addSource',
        source: {
          key: 'tone',
          name: 'tone.wav',
          path: join(footage, 'tone.wav'),
          kind: 'audio',
          frames: 90,
          hasSound: true,
        },
      },
      {
        type: 'addPiece',
        piece: {
          track: 'music-1',
          source: 'source-3',
          clip: 'clip-1',
          at: 0,
          in: 0,
          length: 90,
          fadeIn: 30,
          fadeOut: 30,
        },
      },
    ]);

    await exportFilm(film, target, config);

    const sound = await readSound(target);
    const getPeak = (seconds: number): number =>
      Math.max(
        ...sound
          .subarray(seconds * SAMPLE_RATE, (seconds + 0.02) * SAMPLE_RATE)
          .map(Math.abs),
      );
    const full = getPeak(1.5);

    expect(getPeak(0) / full).toBeLessThan(0.05);
    expect(getPeak(0.5) / full).toBeCloseTo(0.5, 1);
    expect(getPeak(2.5) / full).toBeCloseTo(0.5, 1);
    expect(getPeak(2.97) / full).toBeLessThan(0.05);
  });

  it('should stop when it is aborted', async () => {
    const film = createTestFilm([{ in: 0, out: 600 }]);

    await expect(
      exportFilm(film, join(output, 'aborted.mp4'), {
        ...config,
        signal: AbortSignal.timeout(100),
      }),
    ).rejects.toThrow('aborted');
  });
});
