import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { ReadableStream } from 'node:stream/web';

/** file on the internet that never changes */
export interface RemoteFile {
  url: string;
  /** size in bytes, to show how far the download is */
  size: number;
  /** fingerprint of the content, absent for a file too small to matter */
  sha256?: string;
}

/**
 * downloads a file once
 * @param file file to get
 * @param path where it goes
 * @param options how to get it
 * @param options.onBytes receives the number of bytes of each part
 * @param options.signal stops the download
 * @throws {Error} when it cannot be reached or holds something else
 */
export async function download(
  file: RemoteFile,
  path: string,
  options: { onBytes: (bytes: number) => void; signal?: AbortSignal },
): Promise<void> {
  if (existsSync(path)) {
    return;
  }

  const { onBytes, signal } = options;
  const draft = `${path}.part`;
  const hash = createHash('sha256');
  const response = await fetch(file.url, { signal });

  if (!response.ok || !response.body) {
    throw new Error(`${file.url} answered with ${response.status}`);
  }

  await mkdir(dirname(path), { recursive: true });
  await pipeline(
    Readable.fromWeb(response.body as ReadableStream),
    new Transform({
      transform: (chunk: Buffer, _, done) => {
        hash.update(chunk);
        onBytes(chunk.length);
        done(null, chunk);
      },
    }),
    createWriteStream(draft),
    { signal },
  );

  if (file.sha256 && hash.digest('hex') !== file.sha256) {
    await rm(draft);

    throw new Error(`${file.url} is not the file that was expected`);
  }

  await rename(draft, path);
}
