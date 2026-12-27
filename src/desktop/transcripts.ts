import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { z } from 'zod';

import { transcriptSchema } from '#speech';

import { readJson, writeJson } from './json-file';

import type { HeardBatch } from '#listening';
import type { Transcript } from '#speech';

/** fingerprints as they are made for footage, so no other file can be named */
const KEY_PATTERN = /^[\da-f]{16}$/;

const draftSchema = z.array(
  z.object({
    language: z.string().optional(),
    texts: z.record(z.string(), z.string()),
    scenes: z.array(
      z.object({ start: z.number(), end: z.number(), seen: z.string() }),
    ),
  }),
);

/** what was written down for each source, kept because it was paid for */
export class TranscriptStore {
  readonly #directory: string;

  /**
   * opens the store
   * @param directory folder with one file for each source
   */
  constructor(directory: string) {
    this.#directory = directory;
  }

  /**
   * reads a transcript
   * @param key fingerprint of the source
   * @returns transcript, or nothing when there is none
   */
  public async open(key: string): Promise<Transcript | undefined> {
    return readJson(this.#getPath(key), (value) =>
      transcriptSchema.parse(value),
    );
  }

  /**
   * keeps a transcript, which replaces what was heard on the way to it
   * @param key fingerprint of the source
   * @param transcript transcript to keep
   */
  public async save(key: string, transcript: Transcript): Promise<void> {
    await writeJson(this.#getPath(key), transcript);
    await rm(this.#getPath(key, 'draft'), { force: true });
  }

  /**
   * reads what was heard before a reading was stopped
   * @param key fingerprint of the source
   * @returns finished parts, or nothing when there are none
   */
  public async openDraft(key: string): Promise<HeardBatch[] | undefined> {
    return readJson(this.#getPath(key, 'draft'), (value) =>
      draftSchema.parse(value),
    );
  }

  /**
   * keeps what was heard so far
   * @param key fingerprint of the source
   * @param batches finished parts
   */
  public async saveDraft(key: string, batches: HeardBatch[]): Promise<void> {
    await writeJson(this.#getPath(key, 'draft'), batches);
  }

  /**
   * finds the file of a source
   * @param key fingerprint of the source
   * @param kind whether it is finished
   * @returns path of the file
   * @throws {Error} when the name is no fingerprint
   */
  #getPath(key: string, kind: 'draft' | 'done' = 'done'): string {
    if (!KEY_PATTERN.test(key)) {
      throw new Error(`${key} is not a fingerprint`);
    }

    return join(
      this.#directory,
      `${key}${kind === 'draft' ? '.part' : ''}.json`,
    );
  }
}
