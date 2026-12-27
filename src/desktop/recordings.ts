import { existsSync } from 'node:fs';
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';

import { runTool } from '#media';

import { findFreePath } from './free-path';

import type { FileHandle } from 'node:fs/promises';

import type { NewRecording } from '#bridge';

/** end of a file that is still being recorded */
const PART = '.part';

/** end of the finished file for each kind of recording */
const EXTENSIONS: Record<NewRecording['kind'], string> = {
  video: '.mov',
  audio: '.wav',
};

/** recordings that are written while the person speaks */
export class RecordingDesk {
  readonly #ffmpeg: string;
  readonly #open = new Map<string, FileHandle>();

  /**
   * gets ready to record
   * @param params what it needs
   * @param params.ffmpeg path or name of ffmpeg
   */
  constructor(params: { ffmpeg: string }) {
    this.#ffmpeg = params.ffmpeg;
  }

  /**
   * opens a new file
   * @param directory folder for the recordings of a film
   * @param recording what it is called and what it holds
   * @returns id for the calls that follow
   */
  public async start(
    directory: string,
    recording: NewRecording,
  ): Promise<string> {
    await mkdir(directory, { recursive: true });

    const extension = EXTENSIONS[recording.kind];
    const target = findFreePath(directory, recording.name, {
      extension,
      isTaken: (path) => existsSync(path) || existsSync(`${path}${PART}`),
    });

    // fails instead of replacing a file that appeared meanwhile
    this.#open.set(target, await open(`${target}${PART}`, 'wx'));

    return target;
  }

  /**
   * adds the next part, so a crash loses a second at most
   * @param id recording to write
   * @param part bytes in the order they were recorded
   */
  public async write(id: string, part: Uint8Array): Promise<void> {
    await this.#find(id).appendFile(part);
  }

  /**
   * ends a recording
   * @param id recording to end
   * @returns path of the finished file
   */
  public async finish(id: string): Promise<string> {
    await this.#find(id).close();

    try {
      await this.#convert(id);
    } finally {
      // until now it would look like a recording that was cut off
      this.#open.delete(id);
    }

    return id;
  }

  /**
   * finishes recordings that were cut off
   * @param directory folder for the recordings of a film
   * @returns paths of the files that could be saved
   */
  public async rescue(directory: string): Promise<string[]> {
    const names = existsSync(directory) ? await readdir(directory) : [];
    const lost = names
      .filter((name) => name.endsWith(PART))
      .map((name) => join(directory, name.slice(0, -PART.length)))
      .filter((path) => !this.#open.has(path));
    const saved: string[] = [];

    for (const path of lost) {
      const { size } = await stat(`${path}${PART}`);

      if (size === 0) {
        await rm(`${path}${PART}`);
        continue;
      }

      try {
        await this.#convert(path);
        saved.push(path);
      } catch {
        // a file that cannot be read stays, so nothing is ever thrown away
      }
    }

    return saved;
  }

  /**
   * finds the file of a recording that runs
   * @param id recording to find
   * @returns its open file
   * @throws {Error} when it has ended
   */
  #find(id: string): FileHandle {
    const file = this.#open.get(id);

    if (!file) {
      throw new Error(`${basename(id)} is not being recorded`);
    }

    return file;
  }

  /**
   * copies the picture as it is into a file with a length and an index
   * @param target path of the finished file
   */
  async #convert(target: string): Promise<void> {
    const extension = extname(target);
    const draft = join(dirname(target), `.${basename(target)}`);

    await runTool(this.#ffmpeg, [
      '-y',
      '-nostdin',
      '-i',
      `${target}${PART}`,
      '-map',
      '0',
      '-c:v',
      'copy',
      '-c:a',
      'pcm_s24le',
      '-f',
      extension.slice(1),
      draft,
    ]);
    await rename(draft, target);
    await rm(`${target}${PART}`);
  }
}
