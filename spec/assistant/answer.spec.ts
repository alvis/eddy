import { describe, expect, it, vi } from 'vitest';

import {
  answerQuestion,
  changeSuggestion,
  getPermission,
  startTalk,
  talkSchema,
} from '#assistant';
import { applyEdits } from '#film';

import { createBench, film, read } from './bench';

import type {
  Permission,
  Suggestion,
  Talk,
  Thought,
  ThoughtRequest,
  ThinkingDesk,
} from '#assistant';

/**
 * lets Claude ask for a tool
 * @param id number that makes its id
 * @param name tool it wants
 * @param input what it wants from the tool
 * @returns block of an answer
 */
const call = (id: number, name: string, input: object = {}): Block => ({
  type: 'tool_use',
  id: `call-${id}`,
  name,
  input: { reason: 'It is shorter.', ...input },
});

const text = (words: string): Block => ({ type: 'text', text: words });

type Block = { type: string } & Record<string, unknown>;

/** answer of Claude in this test */
type Answer = Block[] | { content: Block[]; reason: Thought['reason'] };

const listSuggestions = ({ entries }: Talk): Suggestion[] =>
  entries.flatMap(({ suggestions }) => suggestions);

const TRY = {
  phrases: [{ recording: 'source-1', word: 12, text: 'Try it today,' }],
};

/**
 * sets up a film and a Claude that gives prepared answers
 * @param answers what Claude answers, one after the other
 * @param options what is different from the usual
 * @param options.permissions what Eddy may do
 * @param options.talk conversation so far
 * @returns desk with what happened
 */
function setUp(
  answers: Answer[],
  options: { permissions?: Record<string, Permission>; talk?: Talk } = {},
) {
  const { permissions = {}, talk = startTalk() } = options;
  const state = { talk, film, labels: [] as string[] };
  const controller = new AbortController();
  const requests: ThoughtRequest[] = [];
  const watch = vi.fn(async () => 'Two people.');
  const desk: ThinkingDesk = {
    signal: controller.signal,
    getTalk: () => state.talk,
    setTalk: (next) => {
      state.talk = next;
    },
    getBench: () => createBench(state.film, { watch }),
    getPermission: (tool) => getPermission({ tools: permissions }, tool),
    edit: (edits, label) => {
      state.film = applyEdits(state.film, edits);
      state.labels.push(label);
    },
    think: async (request) => {
      requests.push(structuredClone(request));

      const answer = answers[requests.length - 1] ?? [text('Done.')];
      const { content, reason } = Array.isArray(answer)
        ? {
            content: answer,
            reason: answer.some(({ type }) => type === 'tool_use')
              ? ('tool_use' as const)
              : ('end_turn' as const),
          }
        : answer;

      return { content: content as unknown as Thought['content'], reason };
    },
  };

  return { state, desk, requests, controller, watch };
}

const ask = async (
  desk: ThinkingDesk,
  words = 'Make it shorter.',
): Promise<void> =>
  answerQuestion(desk, {
    text: words,
    situation: 'The playhead is at 0:01.0.',
  });

/**
 * finds the results of the tools in the last message of a request
 * @param request request to Claude
 * @returns what each tool answered
 */
function listResults(
  request: ThoughtRequest,
): Array<{ id: string; content: string; isError?: boolean }> {
  const { content } = request.messages.at(-1)!;

  return (content as unknown as Array<Record<string, unknown>>).map(
    ({ tool_use_id: id, content: result, is_error: isError }) => ({
      id: id as string,
      content: result as string,
      ...(isError === true && { isError }),
    }),
  );
}

describe('fn:answerQuestion', () => {
  it('should look, change the film and answer', async () => {
    const { state, desk, requests } = setUp([
      [
        { type: 'thinking', thinking: 'I read it first.', signature: 'a' },
        { type: 'thinking', thinking: '', signature: 'b' },
        call(1, 'read_film'),
      ],
      [call(2, 'cut_fillers')],
      [text('I cut one filler.')],
    ]);

    await ask(desk);

    expect(read(state.film)).not.toContain('um');
    expect(state.labels).toEqual(['Cut a filler']);
    expect(state.talk.entries).toEqual([
      {
        id: 'entry-1',
        author: 'you',
        text: 'Make it shorter.',
        steps: [],
        suggestions: [],
      },
      {
        id: 'entry-2',
        author: 'eddy',
        text: 'I cut one filler.',
        steps: [
          { label: 'I read it first.', state: 'note' },
          { label: 'Read the film', state: 'done' },
          { label: 'Cut a filler', state: 'done' },
        ],
        suggestions: [],
      },
    ]);
    expect(listResults(requests[1]!)[0]!.content).toContain('Film "Launch"');
    expect(listResults(requests[2]!)[0]!.content).toBe(
      'Done: Cut a filler. The film is 0:19.5 long now.',
    );
    // the conversation only grows
    expect(requests[2]!.messages.slice(0, 3)).toEqual(requests[1]!.messages);
    expect(requests[2]!.system).toBe(requests[0]!.system);
    expect(talkSchema.parse(state.talk)).toEqual(state.talk);
  });

  it('should tell Claude about the film and what happened since', async () => {
    const { state, desk, requests } = setUp([]);

    await ask(desk);
    desk.setTalk({ ...state.talk, news: ['The person accepted “Zoom in”.'] });
    await ask(desk, 'And now?');

    expect(requests[1]!.messages.at(-1)!.content).toEqual([
      {
        type: 'text',
        text: '<situation>\nSince your last answer: The person accepted “Zoom in”.\n\nThe playhead is at 0:01.0.\n</situation>',
      },
      { type: 'text', text: 'And now?' },
    ]);
    expect(state.talk.news).toEqual([]);
    expect(requests[1]!.messages).toHaveLength(3);
  });

  it('should suggest what the person wants to decide, only once', async () => {
    const { state, desk, requests } = setUp([
      [
        call(1, 'cut_words', TRY),
        call(2, 'cut_words', { ...TRY, reason: 'Again.' }),
      ],
    ]);

    await ask(desk);

    expect(state.film).toBe(film);
    expect(listSuggestions(state.talk)).toEqual([
      {
        id: 'suggestion-1',
        number: 1,
        title: 'Cut 3 words',
        reason: 'It is shorter.',
        tool: 'cut_words',
        input: { reason: 'It is shorter.', ...TRY },
        before: 'Try it today,',
        after: undefined,
        state: 'waiting',
      },
    ]);
    expect(listResults(requests[1]!)).toEqual([
      {
        id: 'call-1',
        content:
          'Suggested: Cut 3 words. It waits for the person and is not part of the film yet.',
      },
      {
        id: 'call-2',
        content: 'This suggestion waits for the person already.',
        isError: true,
      },
    ]);

    const declined = changeSuggestion(state.talk, 'suggestion-1', {
      state: 'declined',
    });

    expect(listSuggestions(declined)).toMatchObject([{ state: 'declined' }]);
    expect(changeSuggestion(declined, 'other', { state: 'waiting' })).toEqual(
      declined,
    );
  });

  it('should tell Claude what went wrong', async () => {
    const { state, desk, requests, watch } = setUp(
      [
        [
          call(1, 'dance'),
          call(2, 'cut_pauses'),
          call(3, 'read_recording', { recording: 'source-7' }),
          call(4, 'watch', {
            recording: 'source-1',
            question: 'Who?',
            from_second: 0,
            to_second: 1,
          }),
        ],
      ],
      { permissions: { cut_pauses: 'off' } },
    );

    watch.mockRejectedValue(new Error('OpenAI cannot be reached.'));
    await ask(desk);

    expect(listResults(requests[1]!).map(({ content }) => content)).toEqual([
      'There is no tool dance.',
      'The person switched this tool off.',
      expect.stringContaining('There is no recording source-7.'),
      'OpenAI cannot be reached.',
    ]);
    expect(state.talk.entries[1]!.steps).toEqual([
      { label: 'Read source-7', state: 'failed' },
      { label: 'Watched source-1 from 0 to 1 seconds', state: 'failed' },
    ]);
  });

  it('should stop when the person wants it', async () => {
    const { state, desk, requests, controller, watch } = setUp([
      [
        call(1, 'watch', {
          recording: 'source-1',
          question: 'Who?',
          from_second: 0,
          to_second: 1,
        }),
        call(2, 'cut_fillers'),
      ],
    ]);

    watch.mockImplementation(async () => {
      controller.abort();

      return 'Two people.';
    });
    await ask(desk);

    expect(requests).toHaveLength(1);
    expect(state.film).toBe(film);
    // every tool got an answer, so the conversation can go on
    expect(listResults({ ...requests[0]!, ...state.talk })).toMatchObject([
      { content: 'Two people.' },
      { content: expect.stringContaining('pressed Stop'), isError: true },
    ]);
  });

  it('should go on after another model took over', async () => {
    const { state, desk } = setUp([
      [
        { type: 'thinking', thinking: 'First.', signature: 'a' },
        text('Let me see.'),
        call(1, 'cut_fillers'),
        { type: 'fallback' },
        { type: 'thinking', thinking: '', signature: 'b' },
        call(2, 'read_film'),
      ],
    ]);

    await ask(desk);

    expect(state.film).toBe(film);
    expect(
      (state.talk.messages[1]!.content as unknown as Block[]).map(
        ({ type }) => type,
      ),
    ).toEqual(['text', 'fallback', 'thinking', 'tool_use']);
    expect(state.talk.messages[2]!.content).toHaveLength(1);
    expect(state.talk.entries[1]!.text).toBe('Let me see.\n\nDone.');
  });

  it('should take a question back that Claude declines', async () => {
    const { state, desk } = setUp([
      { content: [text('I')], reason: 'refusal' },
    ]);

    await ask(desk);

    expect(state.talk.messages).toEqual([]);
    expect(state.talk.entries[1]!.problem).toContain('Try other words');
  });

  it('should tell when an answer is too long', async () => {
    const { state, desk } = setUp([
      { content: [call(1, 'cut_fillers')], reason: 'max_tokens' },
    ]);

    await ask(desk);

    expect(state.film).toBe(film);
    expect(state.talk.messages).toHaveLength(1);
    expect(state.talk.entries[1]!.problem).toContain('too long');
  });

  it('should not go on for ever, and accept an empty answer', async () => {
    const { state, desk, requests } = setUp([
      ...Array.from({ length: 60 }, (_, index) => [call(index, 'check_film')]),
      { content: [], reason: 'end_turn' },
    ]);

    await ask(desk);

    expect(requests).toHaveLength(60);
    expect(state.talk.entries[1]!.problem).toContain('go on');

    const { length } = state.talk.messages;

    await ask(desk, 'go on');

    expect(state.talk.messages).toHaveLength(length + 1);
  });

  it('should go on after the app was closed in the middle', async () => {
    const { state, desk, requests } = setUp([
      [text('Let me see.'), call(1, 'read_film')],
    ]);

    await ask(desk);
    // as the file is when only the first answer was saved
    desk.setTalk({ ...state.talk, messages: state.talk.messages.slice(0, 2) });
    await ask(desk, 'go on');

    expect(requests.at(-1)!.messages.at(-1)!.content).toMatchObject([
      { type: 'tool_result', tool_use_id: 'call-1', is_error: true },
      { type: 'text' },
      { type: 'text', text: 'go on' },
    ]);
  });

  it('should tell a new version what was said before', async () => {
    const { state, desk, requests } = setUp([[text('Hello.')]]);

    await ask(desk, 'Hi.');
    desk.setTalk({ ...state.talk, fingerprint: 'of an older version' });
    await ask(desk, 'Again.');

    expect(requests[1]!.messages).toHaveLength(1);
    expect(JSON.stringify(requests[1]!.messages)).toContain(
      String.raw`Person: Hi.\nYou: Hello.`,
    );
    expect(state.talk.entries).toHaveLength(4);
  });
});
