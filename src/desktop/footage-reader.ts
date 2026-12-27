import { join } from 'node:path';

import { toSeconds } from '#film';
import { askAboutRecording, readRecording, refineTranscript } from '#listening';

import { payFor } from './paid-call';
import { TranscriptStore } from './transcripts';

import type { Footage, StudioApi } from '#bridge';
import type { FrameRate } from '#film';
import type { Transcript } from '#speech';

import type { Wallet } from './paid-call';
import type { PreviewDesk } from './previews';
import type { StudioParams } from './studio';

/** what is needed to listen to footage */
type ReaderParams = Pick<
  StudioParams,
  'announce' | 'config' | 'directory' | 'previews' | 'wordModel'
> &
  Wallet & { desk: PreviewDesk };

/** how a source is read */
interface ReadingOptions {
  rate: FrameRate;
  script: string;
  signal: AbortSignal;
}

/** time a still picture stands for, in seconds */
const STILL_SECONDS = 1;

/**
 * creates the calls that listen to footage and look at it
 * @param params what they need from the computer
 * @returns calls of the window
 */
export function createFootageReader(
  params: ReaderParams,
): Pick<
  StudioApi,
  'askAboutFootage' | 'cancelTranscribe' | 'openTranscript' | 'transcribe'
> {
  const { config, directory, previews } = params;
  const store = new TranscriptStore(join(directory, 'transcripts'));
  const running = new Map<string, AbortController>();

  return {
    openTranscript: async (key) => store.open(key),
    transcribe: async (footage, options) => {
      const controller = new AbortController();
      const { signal } = controller;

      running.set(footage.key, controller);

      try {
        const transcript = await readFootage(
          footage,
          { ...options, signal },
          { ...params, store },
        );

        await store.save(footage.key, transcript);

        return transcript;
      } finally {
        running.delete(footage.key);
      }
    },
    cancelTranscribe: async (key) => {
      running.get(key)?.abort();
    },
    askAboutFootage: async (footage, { question, start, end }) => {
      const { text } = await payFor('openai', params, async (key) =>
        askAboutRecording(
          footage,
          { question, span: { start, end } },
          {
            key,
            model: config.models.footage,
            ffmpeg: config.tools.ffmpeg,
            preview: join(previews, footage.key),
          },
        ),
      );

      return text;
    },
  };
}

/**
 * writes down a source, or only finds better times when that was done before
 * @param footage source to read
 * @param options how to read it
 * @param params what is needed from the computer
 * @returns transcript
 */
async function readFootage(
  footage: Footage,
  options: ReadingOptions,
  params: ReaderParams & { store: TranscriptStore },
): Promise<Transcript> {
  const { config, previews, accounts, spending } = params;
  const { desk, store, announce, wordModel } = params;
  const { rate, script, signal } = options;
  const { ffmpeg } = config.tools;
  const { key, frames } = footage;
  const preview = join(previews, key);
  const context = { footage, ffmpeg, signal, preview, wordModel };

  await desk.prepare(footage, rate);

  const known = await store.open(key);

  if (known) {
    return known.timing === 'exact' ? known : refineTranscript(known, context);
  }

  await spending.check();

  return readRecording({
    ...context,
    key: await accounts.getKey('openai'),
    model: config.models.footage,
    seconds: frames ? toSeconds(frames, rate) : STILL_SECONDS,
    script,
    known: await store.openDraft(key),
    onHeard: async (batches) => store.saveDraft(key, batches),
    onCost: async (dollars) => {
      await spending.add({ service: 'openai', dollars });
      await spending.check();
    },
    onProgress: (share) => {
      announce('transcribeProgress', { key, share });
    },
  });
}
