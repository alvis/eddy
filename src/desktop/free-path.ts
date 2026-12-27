import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** characters that file systems or addresses do not take */
const UNSAFE = /[/\\:*?"<>|\p{Cc}\s]+/gu;

/**
 * turns a title into a name that every file system takes
 * @param title title of a film or a line
 * @returns name for a folder or a file
 */
export function cleanName(title: string): string {
  return title.replaceAll(UNSAFE, ' ').trim() || 'Film';
}

/**
 * adds a number to a name until nothing has it
 * @param directory folder to look in
 * @param name wanted name
 * @param options how to look
 * @param options.extension end of the file name, empty for a folder
 * @param options.isTaken tells whether a path is in use
 * @returns path such as `/films/Launch 2`
 */
export function findFreePath(
  directory: string,
  name: string,
  options?: { extension?: string; isTaken?: (path: string) => boolean },
): string {
  const { extension = '', isTaken = existsSync } = { ...options };
  const getPath = (count: number): string =>
    join(
      directory,
      `${[cleanName(name), ...(count > 1 ? [count] : [])].join(' ')}${extension}`,
    );
  let count = 1;

  while (isTaken(getPath(count))) {
    count++;
  }

  return getPath(count);
}
