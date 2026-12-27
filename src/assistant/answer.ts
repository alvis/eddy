import { createPrompt, getFingerprint } from './prompt';
import { changeLastEntry } from './talk';
import { answerToolCall } from './tool-call';

import type {
  BetaContentBlock,
  BetaToolResultBlockParam,
} from '@anthropic-ai/sdk/resources/beta/messages';

import type { Talk } from './talk';
import type { Thought, ThoughtRequest } from './thought';
import type { Desk } from './tool-call';

/** what the person asks */
export interface Question {
  text: string;
  /** part of the film it is about, as the person sees it */
  about?: string;
  /** what Eddy should know about the film and the window right now */
  situation: string;
}

/** desk with a way to ask Claude */
export interface ThinkingDesk extends Desk {
  think: (request: ThoughtRequest) => Promise<Thought>;
}

/** thoughts in one answer, so a mistake cannot cost without end */
const MOST_THOUGHTS = 60;

/** entries of an old conversation that are told to a new version of Eddy */
const REMEMBERED_ENTRIES = 20;

/** blocks that a model leaves behind when another one takes over */
const DROPPED = new Set<BetaContentBlock['type']>([
  'redacted_thinking',
  'thinking',
  'tool_use',
]);

/** what the person reads when an answer ends early */
const PROBLEMS = new Map<Thought['reason'], string>([
  ['refusal', 'Claude did not want to answer this. Try other words.'],
  [
    'max_tokens',
    'The answer became too long. Ask for a smaller part of the film at a time.',
  ],
  [
    'model_context_window_exceeded',
    'This conversation is full. Start a new one, the film stays as it is.',
  ],
]);

const INTERRUPTED = 'Eddy stopped in the middle. Write “go on” to continue.';

/**
 * lets Eddy answer, using its tools for as long as it needs them
 * @param desk film, conversation and Claude
 * @param question what the person asks
 * @returns nothing, the conversation of the desk holds the answer
 */
export async function answerQuestion(
  desk: ThinkingDesk,
  question: Question,
): Promise<void> {
  const prompt = createPrompt();
  const before = refresh(desk.getTalk(), getFingerprint(prompt));

  desk.setTalk(addQuestion(before.talk, question, before.memory));

  for (let count = 0; count < MOST_THOUGHTS; count++) {
    const { messages } = desk.getTalk();
    const { content, reason } = await desk.think({ ...prompt, messages });

    if (reason === 'refusal') {
      // the question is taken back, so the next one is not refused as well
      desk.setTalk({ ...desk.getTalk(), messages: before.talk.messages });
    }

    const problem = PROBLEMS.get(reason);

    if (problem) {
      return endEarly(desk, problem);
    }

    keepThought(desk, content);

    if (reason !== 'tool_use') {
      return undefined;
    }

    await answerToolCalls(desk, content);

    if (desk.signal.aborted) {
      return undefined;
    }
  }

  return endEarly(desk, INTERRUPTED);
}

/**
 * starts over with Claude when Eddy itself has changed since the last answer
 *
 * The service only continues a conversation with the same instructions and tools.
 * @param talk conversation so far
 * @param fingerprint instructions and tools of this version
 * @returns conversation, and what a new one has to know about the old one
 */
function refresh(
  talk: Talk,
  fingerprint: string,
): { talk: Talk; memory: string } {
  if (talk.fingerprint === fingerprint) {
    return { talk, memory: '' };
  }

  const memory = talk.entries
    .slice(-REMEMBERED_ENTRIES)
    .map(({ author, text }) =>
      author === 'you' ? `Person: ${text}` : `You: ${text}`,
    )
    .join('\n');

  return { talk: { ...talk, fingerprint, messages: [] }, memory };
}

/**
 * adds a question and an empty answer
 * @param talk conversation so far
 * @param question what the person asks
 * @param memory earlier conversation that Claude does not know
 * @returns conversation in which Eddy is next
 */
function addQuestion(talk: Talk, question: Question, memory: string): Talk {
  const { text, about, situation } = question;
  const { length } = talk.entries;
  const notes = [
    ...(memory ? [`Said before in this conversation:\n${memory}`] : []),
    ...(talk.news.length > 0
      ? [`Since your last answer: ${talk.news.join(' ')}`]
      : []),
    situation,
  ].join('\n\n');

  return {
    ...talk,
    news: [],
    messages: [
      ...talk.messages,
      {
        role: 'user',
        content: [
          ...closeToolCalls(talk),
          { type: 'text', text: `<situation>\n${notes}\n</situation>` },
          { type: 'text', text },
        ],
      },
    ],
    entries: [
      ...talk.entries,
      {
        id: `entry-${length + 1}`,
        author: 'you',
        text,
        about,
        steps: [],
        suggestions: [],
      },
      {
        id: `entry-${length + 2}`,
        author: 'eddy',
        text: '',
        steps: [],
        suggestions: [],
      },
    ],
  };
}

/**
 * answers tools that were asked for when the app was closed
 *
 * The service does not go on with a conversation in which a tool has no answer.
 * @param talk conversation so far
 * @returns one failure for each of them
 */
function closeToolCalls(talk: Talk): BetaToolResultBlockParam[] {
  const last = talk.messages.at(-1);
  const blocks =
    last?.role === 'assistant' && Array.isArray(last.content)
      ? last.content
      : [];

  return blocks
    .filter((block) => block.type === 'tool_use')
    .map(({ id }) => ({
      type: 'tool_result',
      tool_use_id: id,
      is_error: true,
      content: 'The app was closed before this was done.',
    }));
}

/**
 * adds what Claude wrote to the conversation
 * @param desk conversation it belongs to
 * @param content everything Claude sent
 */
function keepThought(desk: ThinkingDesk, content: BetaContentBlock[]): void {
  const talk = desk.getTalk();
  const kept = keepAfterFallback(content);
  const texts = content
    .filter((block) => block.type === 'text')
    .map(({ text }) => text);
  const notes = content
    .filter((block) => block.type === 'thinking')
    .filter(({ thinking }) => thinking !== '')
    .map(({ thinking: label }) => ({ label, state: 'note' as const }));

  desk.setTalk(
    changeLastEntry(
      {
        ...talk,
        messages:
          kept.length > 0
            ? [...talk.messages, { role: 'assistant', content: kept }]
            : talk.messages,
      },
      (entry) => ({
        text: joinTexts(entry.text, ...texts),
        steps: [...entry.steps, ...notes],
      }),
    ),
  );
}

/**
 * leaves out what a model wrote before another one took over, as the service asks for
 * @param content everything Claude sent
 * @returns blocks to send back with the next request
 */
function keepAfterFallback(content: BetaContentBlock[]): BetaContentBlock[] {
  const last = content.findLastIndex(({ type }) => type === 'fallback');

  return content.filter(
    ({ type }, index) => index >= last || !DROPPED.has(type),
  );
}

/**
 * uses the tools Claude asks for, one after the other as each may change the film
 * @param desk film and conversation
 * @param content everything Claude sent
 */
async function answerToolCalls(
  desk: ThinkingDesk,
  content: BetaContentBlock[],
): Promise<void> {
  const results: BetaToolResultBlockParam[] = [];
  const last = content.findLastIndex(({ type }) => type === 'fallback');

  for (const block of content.slice(last + 1)) {
    if (block.type === 'tool_use') {
      results.push(await answerToolCall(desk, block));
    }
  }

  const talk = desk.getTalk();

  desk.setTalk({
    ...talk,
    messages: [...talk.messages, { role: 'user', content: results }],
  });
}

/**
 * tells the person why there is no more
 * @param desk conversation it belongs to
 * @param problem reason in plain words
 * @param written what Eddy was writing when it ended
 */
export function endEarly(
  desk: Pick<Desk, 'getTalk' | 'setTalk'>,
  problem: string,
  written = '',
): void {
  desk.setTalk(
    changeLastEntry(desk.getTalk(), ({ text }) => ({
      problem,
      text: joinTexts(text, written),
    })),
  );
}

/**
 * joins what Eddy wrote at different times
 * @param texts texts, of which some may be empty
 * @returns paragraphs
 */
function joinTexts(...texts: string[]): string {
  return texts
    .map((text) => text.trim())
    .filter((text) => text !== '')
    .join('\n\n');
}
