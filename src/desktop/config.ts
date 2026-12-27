import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { parse } from 'smol-toml';
import { z } from 'zod';

/** dollars that may be spent in one month unless told otherwise */
const DEFAULT_LIMIT = 20;

/** loudness video sites bring every film to */
const DEFAULT_LOUDNESS = -14;

const configSchema = z.object({
  files: z
    .object({
      /** folder with one folder for each film */
      films: z.string().default('~/Movies/Eddy'),
    })
    .prefault({}),
  tools: z
    .object({
      ffmpeg: z.string().default('ffmpeg'),
      ffprobe: z.string().default('ffprobe'),
    })
    .prefault({}),
  models: z
    .object({
      /** listens while somebody reads, so the text can follow */
      prompter: z.string().default('gpt-live-transcribe'),
      /** watches and hears recordings, a model of OpenAI */
      footage: z.string().default('gpt-6.3-astra'),
      /** plans, writes and edits as Eddy, a model of Claude */
      eddy: z.string().default('claude-opus-5-6'),
      /** how long Eddy thinks before it answers */
      effort: z
        .enum(['low', 'medium', 'high', 'xhigh', 'max'])
        .default('medium'),
    })
    .prefault({}),
  spending: z
    .object({
      /** dollars that all services together may cost in one month */
      monthly: z.number().nonnegative().default(DEFAULT_LIMIT),
    })
    .prefault({}),
  export: z
    .object({
      /** who encodes the picture, the chip of a Mac by default */
      encoder: z.enum(['auto', 'hardware', 'software']).default('auto'),
      /** loudness of the finished film in LUFS */
      loudness: z.number().default(DEFAULT_LOUDNESS),
      /** parts of the film that are rendered at the same time */
      parallel: z.number().int().positive().default(2),
    })
    .prefault({}),
});

/** settings from `eddy.toml` */
export type Config = z.infer<typeof configSchema>;

/** ffmpeg options of the encoders */
const ENCODERS = {
  hardware: ['-c:v', 'h264_videotoolbox', '-q:v', '65', '-profile:v', 'high'],
  software: ['-c:v', 'libx264', '-preset', 'fast', '-crf', '18'],
};

/**
 * reads the settings, with defaults for everything that is not set
 * @param path path of `eddy.toml`, which may be missing
 * @returns complete settings
 * @throws {Error} when the file cannot be understood
 */
export async function readConfig(path: string): Promise<Config> {
  const text = await readFile(path, 'utf8').catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return '';
    }

    throw error;
  });
  const config = configSchema.parse(parse(text));

  return {
    ...config,
    files: { films: config.files.films.replace(/^~(?=\/|$)/, () => homedir()) },
  };
}

/**
 * chooses the encoder for a computer
 * @param encoder choice from the settings
 * @param platform operating system, as Node names it
 * @returns ffmpeg options
 */
export function getEncoderArgs(
  encoder: Config['export']['encoder'],
  platform: NodeJS.Platform,
): string[] {
  const isHardware =
    encoder === 'hardware' || (encoder === 'auto' && platform === 'darwin');

  return isHardware ? ENCODERS.hardware : ENCODERS.software;
}

/**
 * tells where the settings of a person lie
 * @param directory folder the app keeps its own files in
 * @returns path of `eddy.toml`
 */
export function getConfigPath(directory: string): string {
  return join(directory, 'eddy.toml');
}
