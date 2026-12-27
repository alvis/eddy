import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { z } from 'zod';

import { download } from './download';
import { toFloats } from './sound';

import type { Worker } from 'node:worker_threads';

import type { Sounds, Vocabulary } from '#speech';

import type { RemoteFile } from './download';

/** files of a model that hears the letters of a language */
export interface WordModelFiles {
  /** name of the folder they are kept in */
  version: string;
  model: RemoteFile;
  vocabulary: RemoteFile;
}

/** what the word model needs */
export interface WordModelParams {
  /** folder for models */
  directory: string;
  files?: WordModelFiles;
  /** starts the thread the model runs in, with the path of the model as its data */
  createWorker: (options: { workerData: { path: string } }) => Worker;
  /** receives the finished share of the download */
  onProgress?: (share: number) => void;
}

/** answer of the thread */
type Reply =
  | { id: number; scores: Float32Array; moments: number }
  | { id: number; reason: string };

/** version of the files on Hugging Face */
const REVISION = '3bf7ccf2e5215a7ae70e3d64442732c6cbdde945';

const ADDRESS = `https://huggingface.co/Cis-Labs/omniasr-ctc-300m-forced-aligner/resolve/${REVISION}`;

/**
 * model for more than 1,600 languages, made by Meta and prepared by Cis Labs,
 * both under the Apache 2.0 license
 */
export const WORD_MODEL: WordModelFiles = {
  version: `omniasr-ctc-300m-${REVISION}`,
  model: {
    url: `${ADDRESS}/onnx/model_quantized.onnx`,
    size: 366_697_972,
    sha256: 'd71a6b19e0a5300682653028bb20552984ca96f23a0b827a641e6b88a4468716',
  },
  vocabulary: { url: `${ADDRESS}/vocab.json`, size: 134_000 },
};

/** signs of the model that are no letters */
const SILENCE = '<pad>';
const SPACE = '|';

/** hears where the letters of a text are said, on this computer */
export class WordModel {
  readonly #params: Required<Omit<WordModelParams, 'onProgress'>> &
    Pick<WordModelParams, 'onProgress'>;
  readonly #waiting = new Map<number, (reply: Reply) => void>();
  #ready?: Promise<{ worker: Worker; vocabulary: Vocabulary }>;
  #count = 0;

  /**
   * prepares a model that is loaded when it is first needed
   * @param params what it needs
   */
  constructor(params: WordModelParams) {
    this.#params = { files: WORD_MODEL, ...params };
  }

  /**
   * gets the model, from the internet when it is needed for the first time
   * @returns whether it can be used, which needs the internet once
   */
  public async prepare(): Promise<boolean> {
    try {
      this.#ready ??= this.#load();
      await this.#ready;

      return true;
    } catch {
      // tries again when the next recording is read
      this.#ready = undefined;

      return false;
    }
  }

  /**
   * listens to a part of a recording
   * @param sound samples with 16 bits
   * @returns how well each letter fits to each moment, with the letters
   * @throws {Error} when the model fails
   */
  public async hear(
    sound: Buffer,
  ): Promise<{ sounds: Sounds; vocabulary: Vocabulary }> {
    const { worker, vocabulary } = await (this.#ready ??= this.#load());
    const id = this.#count++;
    const reply = await new Promise<Reply>((resolve) => {
      this.#waiting.set(id, resolve);
      worker.postMessage({ id, samples: toFloats(sound) });
    });

    if ('reason' in reply) {
      throw new Error(reply.reason);
    }

    return {
      vocabulary,
      sounds: {
        scores: reply.scores,
        moments: reply.moments,
        signs: { silence: vocabulary[SILENCE]!, space: vocabulary[SPACE]! },
      },
    };
  }

  /** gives the memory of the model back, it is loaded again when needed */
  public async close(): Promise<void> {
    const ready = await this.#ready?.catch(() => null);

    this.#ready = undefined;
    await ready?.worker.terminate();
  }

  /**
   * downloads the files and starts the thread
   * @returns thread with the letters the model knows
   */
  async #load(): Promise<{ worker: Worker; vocabulary: Vocabulary }> {
    const { directory, files, createWorker, onProgress } = this.#params;
    const folder = join(directory, files.version);
    const paths = {
      model: join(folder, 'model.onnx'),
      vocabulary: join(folder, 'vocabulary.json'),
    };
    const size = files.model.size + files.vocabulary.size;
    let finished = 0;
    const onBytes = (bytes: number): void => {
      finished += bytes;
      onProgress?.(Math.min(1, finished / size));
    };

    await download(files.vocabulary, paths.vocabulary, { onBytes });
    await download(files.model, paths.model, { onBytes });

    const vocabulary = z
      .record(z.string(), z.number())
      .parse(JSON.parse(await readFile(paths.vocabulary, 'utf8')));
    const worker = createWorker({ workerData: { path: paths.model } });

    worker.on('message', (reply: Reply) => {
      this.#waiting.get(reply.id)!(reply);
      this.#waiting.delete(reply.id);
    });
    // a thread that breaks answers everybody who waits
    worker.on('error', (error) => {
      this.#ready = undefined;

      for (const [id, resolve] of this.#waiting) {
        resolve({ id, reason: (error as Error).message });
      }

      this.#waiting.clear();
    });

    return { worker, vocabulary };
  }
}
