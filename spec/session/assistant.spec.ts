import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startTalk } from '#assistant';
import { applyEdit } from '#film';
import { createSessionStore, findTopic, getPlans } from '#session';

import { film, read } from '../assistant/bench';
import { transcripts } from '../speech/fixtures';

import { announce, bridge } from './fake-bridge';

import type { Thought } from '#assistant';
import type { SessionStore } from '#session';

const say = (words: string): Thought =>
  ({
    content: [{ type: 'text', text: words }],
    reason: 'end_turn',
  }) as unknown as Thought;

const call = (name: string, input: object): Thought =>
  ({
    content: [{ type: 'tool_use', id: `call-${name}`, name, input }],
    reason: 'tool_use',
  }) as unknown as Thought;

const CUT = call('cut_words', {
  reason: 'It is stronger.',
  phrases: [{ recording: 'source-1', word: 7, text: 'Now it' }],
});

const WHOLE = read(film);
const SHORT = WHOLE.replace('Now it ', '');

describe('working with Eddy', () => {
  let store: SessionStore;

  const getSuggestion = () =>
    store.getState().talk.entries.at(-1)?.suggestions[0];

  const getSituation = (): string =>
    JSON.stringify(bridge.think.mock.lastCall?.[0].messages.at(-1));

  beforeEach(() => {
    store = createSessionStore({ id: 'Launch', film }, bridge);
    store.setState({ transcripts });
    store.getState().connect();
  });

  afterEach(() => {
    vi.clearAllMocks();
    bridge.think.mockReset();
  });

  const suggest = async (): Promise<void> => {
    bridge.think.mockResolvedValueOnce(CUT).mockResolvedValueOnce(say('Look.'));
    await store.getState().ask('Make it shorter.');
  };

  describe('fn:ask', () => {
    it('should show the answer while it is written, and save it', async () => {
      bridge.think.mockImplementationOnce(async () => {
        announce('thoughtText', { text: 'Hel' });
        announce('thoughtText', { text: 'lo.' });
        expect(store.getState().thought).toBe('Hello.');
        // one question at a time
        await store.getState().ask('And?');

        return say('Hello.');
      });
      await store.getState().ask('Hi.', { label: 'Clip 1', detail: 'clip-1' });

      const { talk, thought } = store.getState();

      expect(thought).toBeUndefined();
      expect(talk.entries).toMatchObject([
        { author: 'you', text: 'Hi.', about: 'Clip 1' },
        { author: 'eddy', text: 'Hello.' },
      ]);
      expect(getSituation()).toContain('The person means clip-1.');
      expect(getSituation()).toContain('on the Edit screen');
      await vi.waitFor(() => {
        expect(bridge.saveTalk).toHaveBeenLastCalledWith('Launch', talk);
      });
    });

    it('should change the film as steps of Eddy', async () => {
      bridge.think
        .mockResolvedValueOnce(call('cut_fillers', { reason: 'Cleaner.' }))
        .mockResolvedValueOnce(say('Done.'));
      await store.getState().ask('Clean it up.');

      expect(store.getState().history.done).toMatchObject([
        { author: 'eddy', label: 'Cut a filler' },
      ]);

      store.getState().undo();
      expect(store.getState().talk.news).toEqual([
        'The person took back “Cut a filler”.',
      ]);

      bridge.think.mockResolvedValueOnce(say('Fine.'));
      await store.getState().ask('Better.');
      expect(getSituation()).toContain('took back “Cut a filler”');
      expect(getSituation()).toContain('read it again');

      bridge.think.mockResolvedValueOnce(say('Yes.'));
      await store.getState().ask('Really?');
      expect(getSituation()).not.toContain('read it again');
    });

    it('should leave out what the person switched off', async () => {
      const { setPermission, ask } = store.getState();

      await setPermission('cut_fillers', 'off');
      expect(bridge.savePreferences).toHaveBeenCalledWith({
        tools: { cut_fillers: 'off' },
      });

      bridge.think
        .mockResolvedValueOnce(call('cut_fillers', { reason: 'Cleaner.' }))
        .mockResolvedValueOnce(say('I may not.'));
      await ask('Clean it up.');

      expect(store.getState().history.film).toBe(film);
      expect(
        JSON.stringify(bridge.think.mock.calls[0]![0].messages[0]),
      ).toContain('switched these tools off: cut_fillers');

      bridge.savePreferences.mockRejectedValueOnce(new Error('no room'));
      await setPermission('cut_fillers', 'does');
      expect(store.getState().notice).toBe('no room');
    });

    it('should tell why there is no answer', async () => {
      bridge.think.mockRejectedValueOnce(
        new Error(
          "Error invoking remote method 'eddy:think': Error: Claude cannot be reached.",
        ),
      );
      await store.getState().ask('Hi.');

      expect(store.getState().talk.entries.at(-1)).toMatchObject({
        text: '',
        problem: 'Claude cannot be reached.',
      });
      expect(store.getState().thought).toBeUndefined();
    });

    it('should stop and keep what was written', async () => {
      bridge.think.mockImplementationOnce(async () => {
        announce('thoughtText', { text: 'I will' });
        await store.getState().stopThinking();
        throw new Error('aborted');
      });
      await store.getState().ask('Hi.');

      expect(bridge.cancelThink).toHaveBeenCalledOnce();
      expect(store.getState().talk.entries.at(-1)).toMatchObject({
        text: 'I will',
        problem: 'Stopped.',
      });
    });

    it('should not wait for a recording that is looked at', async () => {
      const watch = call('watch', {
        recording: 'source-1',
        question: 'Who?',
        from_second: 0,
        to_second: 1,
      });

      bridge.askAboutFootage.mockResolvedValueOnce('One person.');
      bridge.think
        .mockResolvedValueOnce(watch)
        .mockResolvedValueOnce(say('One.'));
      await store.getState().ask('Who is there?');
      expect(getSituation()).toContain('One person.');

      bridge.askAboutFootage.mockImplementationOnce(async () => {
        void store.getState().stopThinking();

        return new Promise(() => {});
      });
      bridge.think.mockResolvedValueOnce(watch);
      await store.getState().ask('Who is there?');

      expect(store.getState().talk.entries.at(-1)).toMatchObject({
        steps: [{ state: 'failed' }],
      });
    });

    it('should start over', async () => {
      bridge.think.mockResolvedValueOnce(say('Hello.'));
      await store.getState().ask('Hi.');
      await store.getState().startNewTalk();

      expect(store.getState().talk).toEqual(startTalk());
    });
  });

  describe('fn:setAssistantOpen', () => {
    it('should make room for the film', () => {
      store.getState().setAssistantOpen(false);

      expect(store.getState().isAssistantOpen).toBe(false);
    });
  });

  describe('suggestions', () => {
    it('should accept one, take it back and make it again', async () => {
      await suggest();
      expect(read(store.getState().history.film)).toBe(WHOLE);

      store.getState().acceptSuggestion('suggestion-1');
      expect(read(store.getState().history.film)).toBe(SHORT);
      expect(store.getState().history.done).toMatchObject([
        { author: 'eddy', label: 'Cut 2 words', suggestion: 'suggestion-1' },
      ]);
      expect(getSuggestion()?.state).toBe('accepted');

      store.getState().undo();
      expect(read(store.getState().history.film)).toBe(WHOLE);
      expect(getSuggestion()?.state).toBe('waiting');

      store.getState().redo();
      expect(getSuggestion()?.state).toBe('accepted');
      expect(store.getState().talk.news).toEqual([
        'The person accepted “Cut 2 words”.',
        'The person took back “Cut 2 words”.',
        'The person made again “Cut 2 words”.',
      ]);
    });

    it('should decline one', async () => {
      await suggest();
      store.getState().declineSuggestion('suggestion-1');

      expect(getSuggestion()?.state).toBe('declined');
      expect(read(store.getState().history.film)).toBe(WHOLE);

      store.getState().reopenSuggestion('suggestion-1');
      expect(getSuggestion()?.state).toBe('waiting');
      expect(store.getState().talk.news).toEqual([
        'The person declined “Cut 2 words”.',
        'The person wants to think again about “Cut 2 words”.',
      ]);
    });

    it('should show where one belongs, as long as it fits', async () => {
      await suggest();
      store.getState().setAssistantOpen(false);
      store.getState().openSuggestion('suggestion-1');

      const [planned] = getPlans(store.getState());

      expect(store.getState()).toMatchObject({
        suggestion: 'suggestion-1',
        isAssistantOpen: true,
        frame: planned!.plan!.frame,
      });

      store.getState().seek(0);
      store.getState().edit([{ type: 'removeClip', clip: 'clip-1' }]);
      store.getState().openSuggestion('suggestion-1');
      expect(store.getState().frame).toBe(0);
    });

    it('should play one without making it', async () => {
      await suggest();

      const { playSuggestion, setPlaying } = store.getState();
      const getDraft = () => store.getState().draft;
      const playing = playSuggestion('suggestion-1');

      expect(read(getDraft()!.film)).toBe(SHORT);
      expect(store.getState()).toMatchObject({
        preview: 'suggestion-1',
        isPlaying: true,
      });

      setPlaying(false);
      await playing;
      expect(getDraft()).toBeUndefined();
      expect(store.getState().preview).toBeUndefined();

      // the same button ends it
      void playSuggestion('suggestion-1');
      await playSuggestion('suggestion-1');
      expect(getDraft()).toBeUndefined();
      expect(store.getState().isPlaying).toBe(false);

      // so does any change of the film
      void playSuggestion('suggestion-1');
      store.getState().edit([{ type: 'rename', name: 'Short' }]);
      expect(getDraft()).toBeUndefined();
      expect(store.getState().history.film.name).toBe('Short');
    });

    it('should tell when the film has changed too much for one', async () => {
      await suggest();
      expect(getPlans(store.getState())).toMatchObject([
        { suggestion: { id: 'suggestion-1' }, plan: { title: 'Cut 2 words' } },
      ]);
      expect(getPlans(store.getState())).toBe(getPlans(store.getState()));

      store.getState().edit([{ type: 'removeClip', clip: 'clip-1' }]);
      expect(getPlans(store.getState())[0]?.plan).toBeUndefined();

      store.getState().acceptSuggestion('suggestion-1');
      expect(store.getState().notice).toBeDefined();
      store.getState().dismissNotice();
      await store.getState().playSuggestion('suggestion-1');
      expect(store.getState().notice).toBeDefined();
      expect(getSuggestion()?.state).toBe('waiting');
    });
  });

  describe('fn:findTopic', () => {
    it('should name the marked words', () => {
      const mark = (first: number, last: number) => {
        store.getState().mark({
          anchor: { source: 'source-1', index: first },
          focus: { source: 'source-1', index: last },
        });
      };

      expect(findTopic(store.getState())).toBeUndefined();

      mark(12, 14);
      expect(findTopic(store.getState())).toEqual({
        label: '“Try it today,”',
        detail: 'the words 12 to 14 of source-1: "Try it today,"',
      });

      mark(0, 16);
      expect(findTopic(store.getState())?.label).toBe(
        '“Every week I lost um a morni…”',
      );
    });

    it('should name what is selected', () => {
      const { edit, select } = store.getState();

      edit([
        {
          type: 'addPiece',
          piece: {
            track: 'music-1',
            source: 'source-3',
            clip: 'clip-1',
            at: 0,
            in: 0,
            length: 60,
          },
        },
        {
          type: 'addZoom',
          zoom: { clip: 'clip-1', at: 30, length: 30, scale: 2, x: 0, y: 0 },
        },
      ]);

      const topics = (
        [
          ['clip', 'clip-1'],
          ['join', 'clip-1'],
          ['piece', 'piece-1'],
          ['zoom', 'zoom-1'],
          ['track', 'music-1'],
        ] as const
      ).map(([kind, id]) => {
        select({ kind, id });

        return findTopic(store.getState());
      });

      expect(topics).toEqual([
        {
          label: 'Clip 1',
          detail: 'the part of the film at 0:00.0 to 0:20.0, from source-1',
        },
        { label: 'Cut before clip 1', detail: 'the cut at 0:00.0' },
        { label: 'song.mp3', detail: 'piece-1 at 0:00.0 to 0:02.0' },
        { label: 'Zoom', detail: 'zoom-1 at 0:01.0 to 0:02.0' },
        { label: 'Music', detail: 'the layer music-1' },
      ]);
    });

    it('should name the line the person writes', () => {
      const written = createSessionStore(
        {
          id: 'Launch',
          film: applyEdit(film, {
            type: 'addLines',
            lines: [{ text: 'Meet Slot.' }],
          }),
        },
        bridge,
      );

      written.getState().openWorkspace('write');
      expect(findTopic(written.getState())).toBeUndefined();
      written.getState().openWorkspace('write', 'line-1');
      expect(findTopic(written.getState())).toEqual({
        label: 'Line 1',
        detail: 'line-1 of the script: "Meet Slot."',
      });
    });
  });
});
