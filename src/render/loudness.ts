import { z } from 'zod';

import { runTool } from '#media';

/** highest peak that stays clean after encoding, one decibel below full */
const PEAK_LIMIT = 0.89;

const measurementSchema = z.object({ input_i: z.string() });

/**
 * measures a sound and works out how to bring it to a loudness
 * @param input ffmpeg arguments that read the sound
 * @param config how to measure
 * @param config.ffmpeg path or name of ffmpeg
 * @param config.loudness wanted loudness in LUFS
 * @param config.signal stops the measurement when it is aborted
 * @returns ffmpeg arguments that apply one level to the whole sound, none for silence
 */
export async function measureLoudness(
  input: string[],
  config: { ffmpeg: string; loudness: number; signal?: AbortSignal },
): Promise<string[]> {
  const { ffmpeg, loudness, signal } = config;
  const { stderr } = await runTool(
    ffmpeg,
    [
      '-nostdin',
      ...input,
      '-af',
      'loudnorm=print_format=json',
      '-f',
      'null',
      '-',
    ],
    { signal },
  );
  const measurement = measurementSchema.parse(
    JSON.parse(
      stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1),
    ),
  );

  const gain = loudness - Number(measurement.input_i);

  // silence is measured as minus infinity
  if (!Number.isFinite(gain)) {
    return [];
  }

  // one level for the whole film keeps quiet and loud parts apart
  return [
    '-af',
    `volume=${gain}dB,alimiter=limit=${PEAK_LIMIT}:level=false:latency=true`,
  ];
}
