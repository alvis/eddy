import { answerAbout } from '#services';

import { showFootage } from './pictures';
import { readSound, toWave } from './sound';

import type { Footage } from '#bridge';
import type { CallOptions } from '#services';

import type { TimeSpan } from './sound';

/**
 * asks a model about a part of a recording
 * @param footage recording to look at
 * @param request what to ask
 * @param request.question question in plain words
 * @param request.span part to look at, in seconds
 * @param options how to look at it
 * @param options.preview folder with the preview files of the recording
 * @param options.ffmpeg path or name of ffmpeg
 * @returns answer and its price
 */
export async function askAboutRecording(
  footage: Footage,
  request: { question: string; span: TimeSpan },
  options: CallOptions & { preview: string; ffmpeg: string },
): Promise<{ text: string; dollars: number }> {
  const { question, span } = request;
  const { ffmpeg, signal } = options;

  return answerAbout(
    {
      question,
      sheets: await showFootage(footage, span, options),
      sounds: footage.hasSound
        ? [
            {
              part: 0,
              wave: toWave(
                await readSound(footage.path, { ffmpeg, signal, span }),
              ),
            },
          ]
        : [],
    },
    options,
  );
}
