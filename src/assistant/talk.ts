import { z } from 'zod';

import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages';

/** version of the conversation files this app reads and writes */
export const TALK_VERSION = 1;

const stepSchema = z.object({
  /** what was done, such as `Read the film`, or a note about it */
  label: z.string(),
  state: z.enum(['running', 'done', 'failed', 'note']),
});

const suggestionSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** why Eddy wants it, in one sentence */
  reason: z.string(),
  /** tool with its input, planned again when the film has changed since */
  tool: z.string(),
  input: z.unknown(),
  /** words before and after, for a change of the script */
  before: z.string().optional(),
  after: z.string().optional(),
  state: z.enum(['waiting', 'accepted', 'declined']),
});

const entrySchema = z.object({
  id: z.string(),
  author: z.enum(['you', 'eddy']),
  text: z.string(),
  /** part of the film the person asks about */
  about: z.string().optional(),
  /** why the answer ended early */
  problem: z.string().optional(),
  steps: z.array(stepSchema),
  suggestions: z.array(suggestionSchema),
});

/** contract of the file that holds the conversation about a film */
export const talkSchema = z.object({
  version: z.literal(TALK_VERSION),
  /** instructions and tools the messages were written with */
  fingerprint: z.string(),
  /** conversation as Claude needs it, which only ever grows */
  messages: z.array(z.custom<BetaMessageParam>()),
  /** conversation as the person sees it */
  entries: z.array(entrySchema),
  /** what the person did since Eddy answered last */
  news: z.array(z.string()),
});

/** conversation about one film */
export type Talk = z.infer<typeof talkSchema>;

/** something that was said, with what was done for it */
export type TalkEntry = z.infer<typeof entrySchema>;

/** one use of a tool */
export type TalkStep = z.infer<typeof stepSchema>;

/** change that waits for the person */
export type Suggestion = z.infer<typeof suggestionSchema>;

/**
 * starts a conversation
 * @returns conversation in which nothing was said
 */
export function startTalk(): Talk {
  return {
    version: TALK_VERSION,
    fingerprint: '',
    messages: [],
    entries: [],
    news: [],
  };
}

/**
 * lists the suggestions that wait for the person
 * @param talk conversation to look at
 * @returns suggestions, oldest first
 */
export function listWaiting(talk: Talk): Suggestion[] {
  return talk.entries
    .flatMap(({ suggestions }) => suggestions)
    .filter(({ state }) => state === 'waiting');
}

/**
 * notes something Eddy has to know when it answers next
 * @param talk conversation it belongs to
 * @param news what the person did, as a sentence
 * @returns changed conversation
 */
export function addNews(talk: Talk, news: string): Talk {
  return { ...talk, news: [...talk.news, news] };
}

/**
 * changes one suggestion
 * @param talk conversation it belongs to
 * @param id suggestion to change
 * @param change values to replace
 * @returns changed conversation
 */
export function changeSuggestion(
  talk: Talk,
  id: string,
  change: Partial<Suggestion>,
): Talk {
  return {
    ...talk,
    entries: talk.entries.map((entry) => ({
      ...entry,
      suggestions: entry.suggestions.map((suggestion) =>
        suggestion.id === id ? { ...suggestion, ...change } : suggestion,
      ),
    })),
  };
}

/**
 * changes the entry that was added last
 * @param talk conversation it belongs to
 * @param change works out the values to replace
 * @returns changed conversation
 */
export function changeLastEntry(
  talk: Talk,
  change: (entry: TalkEntry) => Partial<TalkEntry>,
): Talk {
  return {
    ...talk,
    entries: talk.entries.map((entry, index, { length }) =>
      index === length - 1 ? { ...entry, ...change(entry) } : entry,
    ),
  };
}
