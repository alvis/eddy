import { runTool } from '#media';

/** samples per second that speech models take */
export const SAMPLE_RATE = 16_000;

/** size of one sample in bytes */
const SAMPLE_BYTES = 2;

const BYTE_BITS = 8;

/** highest value of a sample */
const SAMPLE_MAX = 32_768;

/** size of the part of a WAV file before its samples */
const HEADER_BYTES = 44;

/** size of most numbers in it */
const NUMBER_BYTES = 4;

/** size of its description, without its name */
const DESCRIPTION_BYTES = 16;

/** part of a recording in seconds */
export interface TimeSpan {
  start: number;
  end: number;
}

/**
 * reads the sound of a file the way speech models take it
 * @param path file to read
 * @param options how to read it
 * @param options.ffmpeg path or name of ffmpeg
 * @param options.signal stops reading
 * @param options.span part to read, everything without it
 * @returns one channel of samples with 16 bits
 */
export async function readSound(
  path: string,
  options: { ffmpeg: string; signal?: AbortSignal; span?: TimeSpan },
): Promise<Buffer> {
  const { ffmpeg, signal, span } = options;
  const { stdout } = await runTool(
    ffmpeg,
    [
      '-nostdin',
      ...(span
        ? ['-ss', String(span.start), '-t', String(span.end - span.start)]
        : []),
      '-i',
      path,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(SAMPLE_RATE),
      '-f',
      's16le',
      '-',
    ],
    { signal },
  );

  return stdout;
}

/**
 * takes a part out of a sound
 * @param sound samples of a recording
 * @param span part to take
 * @returns samples of the part
 */
export function cutSound(sound: Buffer, span: TimeSpan): Buffer {
  return sound.subarray(toByte(span.start), toByte(span.end));
}

/**
 * writes samples as a WAV file
 * @param sound samples
 * @returns whole file
 */
export function toWave(sound: Buffer): Buffer {
  const header = Buffer.alloc(HEADER_BYTES);
  let position = 0;

  const write = (value: number | string, bytes = NUMBER_BYTES): void => {
    position =
      typeof value === 'string'
        ? position + header.write(value, position, 'latin1')
        : header.writeUIntLE(value, position, bytes);
  };

  write('RIFF');
  write(HEADER_BYTES - position - NUMBER_BYTES + sound.length);
  write('WAVEfmt ');
  write(DESCRIPTION_BYTES);
  // whole numbers, one channel
  write(1, 2);
  write(1, 2);
  write(SAMPLE_RATE);
  write(SAMPLE_RATE * SAMPLE_BYTES);
  write(SAMPLE_BYTES, 2);
  write(SAMPLE_BYTES * BYTE_BITS, 2);
  write('data');
  write(sound.length);

  return Buffer.concat([header, sound]);
}

/**
 * converts samples to numbers between -1 and 1
 * @param sound samples with 16 bits
 * @returns the same samples as the word model takes them
 */
export function toFloats(sound: Buffer): Float32Array {
  return Float32Array.from(
    { length: Math.floor(sound.length / SAMPLE_BYTES) },
    (_, index) => sound.readInt16LE(index * SAMPLE_BYTES) / SAMPLE_MAX,
  );
}

/**
 * finds the sample of a moment
 * @param seconds time in seconds
 * @returns position in bytes, always at the start of a sample
 */
function toByte(seconds: number): number {
  return Math.round(seconds * SAMPLE_RATE) * SAMPLE_BYTES;
}
