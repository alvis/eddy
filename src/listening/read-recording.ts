import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { PREVIEW_FILES } from '#bridge';
import { LEVELS_PER_SECOND } from '#film';
import { hear } from '#services';
import {
  findStretches,
  parseHeardText,
  placeWords,
  TRANSCRIPT_VERSION,
} from '#speech';

import { showFootage } from './pictures';
import { cutSound, readSound, toWave } from './sound';

import type { Footage } from '#bridge';
import type { CallOptions, Hearing } from '#services';
import type { HeardWord, LevelSpan, Transcript } from '#speech';

import type { TimeSpan } from './sound';
import type { WordModel } from './word-model';

/** recording with everything that is needed to read it */
export interface ReadingParams extends CallOptions {
  footage: Footage;
  /** length in seconds */
  seconds: number;
  /** folder with the preview files of the recording */
  preview: string;
  ffmpeg: string;
  wordModel: Pick<WordModel, 'hear' | 'prepare'>;
  /** script of the film, which helps with names */
  script?: string;
  /** receives the finished share, from 0 to 1 */
  onProgress: (share: number) => void;
  /** receives the price of each request */
  onCost: (dollars: number) => Promise<void>;
  /** what was heard before the reading was stopped */
  known?: HeardBatch[];
  /** receives everything that was heard so far, as it was paid for */
  onHeard: (batches: HeardBatch[]) => Promise<void>;
}

/** what was heard and seen in one part of a recording */
export type HeardBatch = Omit<Hearing, 'dollars'>;

/** part of a recording that is sent in one request */
interface Batch extends TimeSpan {
  stretches: LevelSpan[];
}

/** part of a recording with its words */
interface HeardPart {
  stretch: LevelSpan;
  words: HeardWord[];
}

/** seconds in one request, so progress is seen and a failure costs little */
const BATCH_SECONDS = 180;

/** requests for the same parts before giving up */
const ATTEMPTS = 2;

/** letters of the text before that a model is told */
const CONTEXT_LENGTH = 400;

/** letters of a script that a model is told, enough for a film of ten minutes */
const SCRIPT_LENGTH = 12_000;

/** share of the work that is done once everything was heard */
const HEARING_SHARE = 0.9;

/**
 * writes down what is said and seen in a recording, with the time of every word
 * @param params recording and how to read it
 * @returns transcript
 */
export async function readRecording(
  params: ReadingParams,
): Promise<Transcript> {
  const { footage, seconds, ffmpeg, signal, wordModel, onProgress } = params;
  const levels = await readLevels(params);
  const sound = footage.hasSound
    ? await readSound(footage.path, { ffmpeg, signal })
    : Buffer.alloc(0);
  // the model is fetched while the service listens
  const preparing = footage.hasSound
    ? wordModel.prepare()
    : Promise.resolve(false);
  const batches = makeBatches(findStretches(levels), seconds);
  const parts: HeardPart[] = [];
  const heard: HeardBatch[] = [];

  for (const [index, batch] of batches.entries()) {
    const before = parts
      .flatMap(({ words }) => words)
      .map(({ shown }) => shown)
      .join('')
      .slice(-CONTEXT_LENGTH);
    const answer =
      params.known?.[index] ??
      (await hearBatch(params, { batch, sound, before }));

    heard.push(answer);
    await params.onHeard(heard);
    parts.push(
      ...batch.stretches.map((stretch, part) => ({
        stretch,
        words: parseHeardText(answer.texts[part]!, answer.language),
      })),
    );
    onProgress(((index + 1) / batches.length) * HEARING_SHARE);
  }

  return {
    version: TRANSCRIPT_VERSION,
    language: heard.find(({ language }) => language)?.language,
    ...(await placeParts(
      parts.filter(({ words }) => words.length > 0),
      { levels, sound, wordModel: (await preparing) ? wordModel : undefined },
    )),
    scenes: heard
      .flatMap(({ scenes }) => scenes)
      .map(({ start, end, seen }) => ({
        start: Math.max(0, start),
        end: Math.min(end, seconds),
        seen,
      }))
      .filter(({ start, end }) => end > start)
      .toSorted((a, b) => a.start - b.start),
  };
}

/**
 * finds the time of every word of a transcript that only has estimates
 * @param transcript transcript that was made without the word model
 * @param params recording it belongs to
 * @returns transcript with exact times, or the same one when the model is still missing
 */
export async function refineTranscript(
  transcript: Transcript,
  params: Pick<
    ReadingParams,
    'ffmpeg' | 'footage' | 'preview' | 'signal' | 'wordModel'
  >,
): Promise<Transcript> {
  const { footage, ffmpeg, signal, wordModel } = params;

  if (!(await wordModel.prepare())) {
    return transcript;
  }

  const levels = await readLevels(params);
  const sound = await readSound(footage.path, { ffmpeg, signal });
  const parts = findStretches(levels)
    .map((stretch) => ({
      stretch,
      // each word lies in the part in which it was heard
      words: transcript.words.filter(
        ({ start }) =>
          start * LEVELS_PER_SECOND >= stretch.start &&
          start * LEVELS_PER_SECOND < stretch.end,
      ),
    }))
    .filter(({ words }) => words.length > 0);

  return {
    ...transcript,
    ...(await placeParts(parts, { levels, sound, wordModel })),
  };
}

/**
 * reads how loud a recording is
 * @param params recording to look at
 * @param params.footage file it comes from
 * @param params.preview folder with its preview files
 * @returns levels, none for a recording without sound
 */
async function readLevels(
  params: Pick<ReadingParams, 'footage' | 'preview'>,
): Promise<Uint8Array> {
  return params.footage.hasSound
    ? readFile(join(params.preview, PREVIEW_FILES.levels))
    : new Uint8Array();
}

/**
 * divides a recording into requests, never in the middle of a sentence
 * @param stretches parts with speech
 * @param seconds length of the recording
 * @returns requests that cover all of it
 */
function makeBatches(stretches: LevelSpan[], seconds: number): Batch[] {
  const batches: Batch[] = [];

  for (let start = 0; start < seconds; start = batches.at(-1)!.end) {
    const wanted = start + BATCH_SECONDS;
    const crossing = stretches.find(
      (stretch) =>
        stretch.start < wanted * LEVELS_PER_SECOND &&
        stretch.end > wanted * LEVELS_PER_SECOND,
    );
    const end = Math.min(
      seconds,
      crossing ? crossing.end / LEVELS_PER_SECOND : wanted,
    );

    batches.push({
      start,
      end,
      stretches: stretches.filter(
        (stretch) =>
          stretch.start >= start * LEVELS_PER_SECOND &&
          stretch.start < end * LEVELS_PER_SECOND,
      ),
    });
  }

  return batches;
}

/**
 * lets the service listen to one part of a recording
 * @param params recording and how to read it
 * @param context what to send
 * @param context.batch part of the recording
 * @param context.sound samples of the whole recording
 * @param context.before text of the part before
 * @returns text of every stretch
 * @throws {Error} when the service leaves out a stretch again and again
 */
async function hearBatch(
  params: ReadingParams,
  context: { batch: Batch; sound: Buffer; before: string },
): Promise<HeardBatch> {
  const { footage, script, onCost } = params;
  const { batch, sound, before } = context;
  const sheets = await showFootage(footage, batch, params);
  const heard: HeardBatch = { texts: {}, scenes: [] };

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const request = {
      before,
      script: script?.slice(0, SCRIPT_LENGTH),
      // the pictures are described the first time
      sheets: attempt === 0 ? sheets : [],
      sounds: batch.stretches
        .map((stretch, part) => ({
          part,
          wave: toWave(cutSound(sound, toSpan(stretch))),
        }))
        .filter(({ part }) => heard.texts[part] === undefined),
    };

    if (request.sheets.length + request.sounds.length === 0) {
      return heard;
    }

    const answer = await hear(request, params);

    await onCost(answer.dollars);
    heard.language ??= answer.language;
    heard.scenes.push(...answer.scenes);
    Object.assign(heard.texts, answer.texts);
  }

  if (batch.stretches.some((_, part) => heard.texts[part] === undefined)) {
    throw new Error(
      `OpenAI did not write down all of ${footage.name}. Try again later.`,
    );
  }

  return heard;
}

/**
 * gives every word its time
 * @param parts parts of the recording with their words
 * @param context what is known about the recording
 * @param context.levels loudness of all of it
 * @param context.sound samples of all of it
 * @param context.wordModel model that hears letters, absent when it is not there
 * @returns words in order, and how sure their times are
 */
async function placeParts(
  parts: HeardPart[],
  context: {
    levels: Uint8Array;
    sound: Buffer;
    wordModel?: Pick<WordModel, 'hear'>;
  },
): Promise<Pick<Transcript, 'timing' | 'words'>> {
  const { levels, sound, wordModel } = context;
  const words: Transcript['words'] = [];
  let isExact = wordModel !== undefined || parts.length === 0;

  for (const { stretch, words: heardWords } of parts) {
    const placed = placeWords(
      {
        words: heardWords,
        stretch,
        // the words are worth more than their exact times
        heard: await wordModel
          ?.hear(cutSound(sound, toSpan(stretch)))
          .catch(() => undefined),
      },
      levels,
    );

    words.push(...placed.words);
    isExact &&= placed.isExact;
  }

  return { timing: isExact ? 'exact' : 'estimated', words };
}

/**
 * converts a part of the levels to seconds
 * @param stretch part counted in levels
 * @returns the same part in seconds
 */
function toSpan(stretch: LevelSpan): TimeSpan {
  return {
    start: stretch.start / LEVELS_PER_SECOND,
    end: stretch.end / LEVELS_PER_SECOND,
  };
}
