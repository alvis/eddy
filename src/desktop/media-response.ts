import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';

import { PREVIEW_FILES } from '#bridge';

const TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.bin': 'application/octet-stream',
};

const KEY_PATTERN = /^[\da-f]{16}$/;

const STATUS = { ok: 200, partial: 206, notFound: 404 };

/**
 * answers a request for a preview file, in parts so videos can jump
 * @param request request of the window
 * @param directory folder with one folder for each source
 * @returns the file or the part that was asked for
 */
export function respondWithPreview(
  request: Request,
  directory: string,
): Response {
  const [key = '', name = ''] = new URL(request.url).pathname
    .slice(1)
    .split('/', 2);
  const path = join(directory, key, name);
  const isKnown =
    KEY_PATTERN.test(key) &&
    Object.values(PREVIEW_FILES).some((file) => file === name);

  if (!isKnown || !existsSync(path)) {
    return new Response(null, { status: STATUS.notFound });
  }

  const { size } = statSync(path);
  const range = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range') ?? '');
  const start = Number(range?.[1] ?? 0);
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;

  return new Response(
    Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream,
    {
      status: range ? STATUS.partial : STATUS.ok,
      headers: {
        'content-type': TYPES[extname(name)]!,
        'content-length': String(end - start + 1),
        'accept-ranges': 'bytes',
        'access-control-allow-origin': '*',
        ...(range && { 'content-range': `bytes ${start}-${end}/${size}` }),
      },
    },
  );
}
