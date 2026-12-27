import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** only the person who uses the computer may read what the app keeps */
const PRIVATE = { mode: 0o600 };

/**
 * writes a file so that a crash never leaves half of it
 * @param path file to write, in a folder that is made when it is missing
 * @param value what it holds
 */
export async function writeJson(path: string, value: unknown): Promise<void> {
  const draft = `${path}.draft`;

  await mkdir(dirname(path), { recursive: true });
  await writeFile(draft, JSON.stringify(value, null, 2), PRIVATE);
  await rename(draft, path);
}

/**
 * reads a file that may not be there yet
 * @param path file to read
 * @param parse checks what it holds
 * @returns its content, or nothing when there is no file
 * @throws {Error} when the file holds something else
 */
export async function readJson<T>(
  path: string,
  parse: (value: unknown) => T,
): Promise<T | undefined> {
  try {
    return parse(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
}
