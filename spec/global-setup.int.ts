import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { runTool } from '#media';

import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  interface ProvidedContext {
    /** directory with the generated footage */
    footage: string;
  }
}

// writes the frame number as ten black or white columns, and a gray level for the file
const drawCode = (level: number): string =>
  `geq=lum='if(lt(Y,120),if(mod(floor(N/pow(2,floor(X/32))),2),235,16),${level})':cb=128:cr=128`;

// one short beep at the start of every second
const BEEP = "aevalsrc='if(lt(mod(t,1),0.02),0.5*sin(2*PI*1000*t),0)':s=48000";

/** sound that is loud for eight seconds and quiet for two, like sentences */
export const VOICE =
  "aevalsrc='if(lt(mod(t,10),8),0.5*sin(600*PI*t),0)':s=16000";

/**
 * generates footage whose frames and seconds can be told apart
 * @param project test project that receives the directory
 * @returns cleanup
 */
export default async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  const directory = await mkdtemp(join(tmpdir(), 'eddy-footage-'));
  const make = async (
    name: string,
    level: number,
    seconds: number,
  ): Promise<unknown> =>
    runTool('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=black:s=320x180:r=30:d=${seconds},${drawCode(level)}`,
      '-f',
      'lavfi',
      '-i',
      `${BEEP}:d=${seconds}`,
      '-pix_fmt',
      'yuv420p',
      join(directory, name),
    ]);

  await Promise.all([
    make('talk.mp4', 60, 20),
    make('screen.mp4', 180, 10),
    runTool('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=white:s=320x180',
      '-frames:v',
      '1',
      join(directory, 'still.png'),
    ]),
    runTool('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'sine=f=440:d=3:r=48000',
      join(directory, 'tone.wav'),
    ]),
    runTool('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `${VOICE}:d=28`,
      join(directory, 'voice.wav'),
    ]),
  ]);

  project.provide('footage', directory);

  return async () => rm(directory, { recursive: true, force: true });
}
