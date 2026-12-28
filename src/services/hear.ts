import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

import { callService, createOpenAI } from './clients';
import { getCost } from './prices';

import type {
  ResponseUsage,
  ResponseUserInputContent,
} from 'openai/resources/responses/responses';

/** part of a recording in which somebody speaks */
export interface SoundPart {
  /** number that names it in the answer */
  part: number;
  /** file in the WAV format */
  wave: Buffer;
}

/** several frames of a recording on one picture */
export interface PictureSheet {
  /** picture in the JPEG format */
  jpeg: Buffer;
  /** time of each frame in seconds, from left to right and from top to bottom */
  times: number[];
}

/** what a model is asked to write down */
export interface HearingRequest {
  sounds: SoundPart[];
  sheets: PictureSheet[];
  /** what was said just before, so names and sentences go on */
  before?: string;
  /** script of the film, which helps with names */
  script?: string;
}

/** what a model heard and saw in one request */
export interface Hearing {
  /** language that is spoken, absent when nobody speaks */
  language?: string;
  /** text of each part by its number */
  texts: Record<number, string>;
  scenes: Array<{ start: number; end: number; seen: string }>;
  dollars: number;
}

/** how a model is called */
export interface CallOptions {
  key: string;
  model: string;
  signal?: AbortSignal;
}

const WRITE_DOWN = `You write down what is said and what is seen in a recording. A video editor cuts the film by your words, so every word counts.

What is said:
- You get the sound in numbered parts. Return one entry for each part, with its number.
- Write every word that is heard, in the language that is spoken, with the usual capitals and punctuation of that language. Do not translate, correct, shorten or explain anything.
- Put sounds of thinking such as "um", words that are said twice by accident, and sentences that are given up into square brackets: "So [um] we [we built] we made it." Use brackets for nothing else.
- Return an empty text for a part in which nobody speaks. Do not write down sounds or music.

What is seen:
- You get frames of the recording on sheets, with the time of each frame in seconds.
- Return one entry for each stretch of time in which the picture stays about the same, with its start and end in seconds. Begin a new entry when an editor would call it another shot or another step on a screen.
- Say in one plain sentence what can be seen: people and what they do, the place, and on a screen the app, the step and important words. Write in the language that is spoken, or in English when nobody speaks.
- Describe only what is visible. Do not guess who somebody is or what they feel.

Return the language that is spoken as a tag such as "en", "yue" or "pt-BR", or an empty text when nobody speaks.`;

const ANSWER = `You watch and listen to a part of a recording for a video editor, who asks a question about it. You get the sound, and frames on sheets with the time of each frame in seconds. Answer in one to four plain sentences and name the seconds you mean. Describe only what is visible or heard. Do not guess who somebody is or what they feel. Say so when the recording does not answer the question.`;

/** settings of every request */
const COMMON = {
  // writing down needs care, but no long thoughts
  reasoning: { effort: 'low' },
  // the recording is not kept by the service
  store: false,
} as const;

const answerSchema = z.object({
  language: z.string(),
  parts: z.array(z.object({ part: z.number(), text: z.string() })),
  scenes: z.array(
    z.object({ start: z.number(), end: z.number(), seen: z.string() }),
  ),
});

/**
 * lets a model write down parts of a recording and describe its frames
 * @param request sounds and pictures
 * @param options how the model is called
 * @returns text of each part and what is seen
 * @throws {Error} when the model gives no answer
 */
export async function hear(
  request: HearingRequest,
  options: CallOptions,
): Promise<Hearing> {
  const { key, model, signal } = options;
  const { output_parsed: answer, usage } = await callService(
    'openai',
    async () =>
      createOpenAI(key).responses.parse(
        {
          ...COMMON,
          model,
          instructions: WRITE_DOWN,
          input: [{ role: 'user', content: describeRequest(request) }],
          text: { format: zodTextFormat(answerSchema, 'recording') },
        },
        { signal },
      ),
  );

  if (!answer) {
    throw new Error('OpenAI did not want to describe this recording.');
  }

  return {
    language: answer.language || undefined,
    texts: Object.fromEntries(
      answer.parts.map(({ part, text }) => [part, text]),
    ),
    scenes: answer.scenes,
    dollars: measureCost(model, usage),
  };
}

/**
 * asks a model a question about a part of a recording
 * @param request sounds and pictures with the question
 * @param options how the model is called
 * @returns answer in a few sentences
 */
export async function answerAbout(
  request: HearingRequest & { question: string },
  options: CallOptions,
): Promise<{ text: string; dollars: number }> {
  const { key, model, signal } = options;
  const { output_text: text, usage } = await callService('openai', async () =>
    createOpenAI(key).responses.create(
      {
        ...COMMON,
        model,
        instructions: ANSWER,
        input: [
          {
            role: 'user',
            content: [
              ...describeRequest(request),
              { type: 'input_text', text: `Question: ${request.question}` },
            ],
          },
        ],
      },
      { signal },
    ),
  );

  return { text, dollars: measureCost(model, usage) };
}

/**
 * works out what a request cost
 * @param model model that answered
 * @param usage tokens as the service counts them
 * @returns cost in dollars
 */
function measureCost(model: string, usage?: ResponseUsage): number {
  if (!usage) {
    return 0;
  }

  const { cached_tokens: cached, cache_write_tokens: stored } =
    usage.input_tokens_details;

  return getCost(model, {
    input: usage.input_tokens - cached - stored,
    cached,
    stored,
    output: usage.output_tokens,
  });
}

/**
 * puts sounds and pictures into the order the model gets them in
 * @param request sounds and pictures
 * @returns content of the message
 */
function describeRequest(request: HearingRequest): ResponseUserInputContent[] {
  const { sounds, sheets, before, script } = request;
  const write = (text: string): ResponseUserInputContent => ({
    type: 'input_text',
    text,
  });

  return [
    ...(script
      ? [
          write(
            `Script of the film, which may differ from what is said:\n${script}`,
          ),
        ]
      : []),
    ...(before ? [write(`Said just before: ${before}`)] : []),
    ...sheets.flatMap(({ jpeg, times }) => [
      write(describeTimes(times)),
      {
        type: 'input_image' as const,
        detail: 'high' as const,
        image_url: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
      },
    ]),
    ...sounds.flatMap(({ part, wave }) => [
      write(`Sound, part ${part}:`),
      {
        type: 'input_audio' as const,
        audio_url: `data:audio/wav;base64,${wave.toString('base64')}`,
      },
    ]),
  ];
}

/**
 * tells when the frames of a sheet were taken
 * @param times seconds of each frame
 * @returns sentence before the sheet
 */
function describeTimes(times: number[]): string {
  const list = times.map((time) => `${time} s`).join(', ');

  return `Frames at ${list}, from left to right and from top to bottom:`;
}
