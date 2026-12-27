import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { applyEdit, createFilm } from '#film';

import {
  removeSelection,
  splitAtPlayhead,
  stepToCut,
  createSessionStore,
  getKeepEdits,
} from '#session';

import { film } from '../film/fixtures';

import type { StudioBridge } from '#bridge';

import type { SessionStore } from '#session';

/** one second of speech, two of silence and one of speech, in hundredths */
const levels = new Uint8Array(400).fill(200).fill(20, 100, 300);

const listeners = new Map<string, (event: never) => void>();

const footage = {
  key: 'new',
  name: 'new.mov',
  path: '/new.mov',
  kind: 'video',
  frames: 120,
  hasSound: true,
} as const;

const bridge = {
  listFilms: vi.fn<StudioBridge['listFilms']>(),
  createFilm: vi.fn<StudioBridge['createFilm']>(),
  openFilm: vi.fn<StudioBridge['openFilm']>(),
  saveFilm: vi.fn<StudioBridge['saveFilm']>(async () => {}),
  chooseFootage: vi.fn<StudioBridge['chooseFootage']>(async () => ['/new.mov']),
  readFootage: vi.fn<StudioBridge['readFootage']>(async () => footage),
  preparePreview: vi.fn<StudioBridge['preparePreview']>(async () => {}),
  exportFilm: vi.fn<StudioBridge['exportFilm']>(async () => '/film.mp4'),
  cancelExport: vi.fn<StudioBridge['cancelExport']>(async () => {}),
  allowDevice: vi.fn<StudioBridge['allowDevice']>(),
  listScreens: vi.fn<StudioBridge['listScreens']>(),
  chooseScreen: vi.fn<StudioBridge['chooseScreen']>(),
  startRecording: vi.fn<StudioBridge['startRecording']>(),
  writeRecording: vi.fn<StudioBridge['writeRecording']>(),
  finishRecording: vi.fn<StudioBridge['finishRecording']>(),
  rescueRecordings: vi.fn<StudioBridge['rescueRecordings']>(),
  startListening: vi.fn<StudioBridge['startListening']>(),
  sendSound: vi.fn<StudioBridge['sendSound']>(),
  stopListening: vi.fn<StudioBridge['stopListening']>(),
  showFile: vi.fn<StudioBridge['showFile']>(),
  listAccounts: vi.fn<StudioBridge['listAccounts']>(async () => []),
  connectAccount: vi.fn<StudioBridge['connectAccount']>(async () => {}),
  disconnectAccount: vi.fn<StudioBridge['disconnectAccount']>(async () => {}),
  readSpending: vi.fn<StudioBridge['readSpending']>(async () => ({
    dollars: 0,
    limit: 20,
  })),
  openTranscript: vi.fn<StudioBridge['openTranscript']>(async () => undefined),
  transcribe: vi.fn<StudioBridge['transcribe']>(),
  cancelTranscribe: vi.fn<StudioBridge['cancelTranscribe']>(async () => {}),
  askAboutFootage: vi.fn<StudioBridge['askAboutFootage']>(),
  think: vi.fn<StudioBridge['think']>(),
  cancelThink: vi.fn<StudioBridge['cancelThink']>(async () => {}),
  openTalk: vi.fn<StudioBridge['openTalk']>(async () => undefined),
  saveTalk: vi.fn<StudioBridge['saveTalk']>(async () => {}),
  readPreferences: vi.fn<StudioBridge['readPreferences']>(async () => ({
    tools: {},
  })),
  savePreferences: vi.fn<StudioBridge['savePreferences']>(async () => {}),
  getDroppedPath: vi.fn<StudioBridge['getDroppedPath']>(),
  subscribe: (name, listener) => {
    listeners.set(name, listener);

    return () => {
      listeners.delete(name);
    };
  },
} satisfies StudioBridge;

const announce = (name: string, event: unknown): void => {
  listeners.get(name)?.(event as never);
};

describe('open film', () => {
  let store: SessionStore;

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => new Response(levels)),
    );
    store = createSessionStore({ id: 'Launch', film }, bridge);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe('fn:createSessionStore', () => {
    describe('changing the film', () => {
      it('should make one step, save it and take it back', async () => {
        const { edit, undo, redo } = store.getState();

        edit([
          { type: 'removeClip', clip: 'clip-1' },
          { type: 'rename', name: 'Short' },
        ]);

        const { history } = store.getState();

        expect(history.film.name).toBe('Short');
        expect(history.done.map(({ label }) => label)).toEqual([
          'Renamed the film to Short',
        ]);

        undo();
        expect(store.getState().history.film).toBe(film);

        redo();
        expect(store.getState().history.film.name).toBe('Short');
        await vi.waitFor(() =>
          expect(bridge.saveFilm).toHaveBeenCalledTimes(3),
        );
        expect(bridge.saveFilm).toHaveBeenLastCalledWith(
          'Launch',
          history.film,
        );
      });

      it('should do nothing without edits or without a change', () => {
        store.getState().edit([]);
        store.getState().undo();

        expect(store.getState().history.done).toEqual([]);
        expect(bridge.saveFilm).not.toHaveBeenCalled();
      });

      it('should tell when a film cannot be saved', async () => {
        bridge.saveFilm.mockRejectedValueOnce('the disk is full');
        store.getState().edit([{ type: 'rename', name: 'Short' }]);

        await vi.waitFor(() =>
          expect(store.getState().notice).toBe('the disk is full'),
        );
        store.getState().dismissNotice();
        expect(store.getState().notice).toBeUndefined();
      });

      it('should show a draft until it is kept or dropped', () => {
        const { tryEdits, finishDraft } = store.getState();

        tryEdits([{ type: 'rename', name: 'Draft' }]);
        expect(store.getState().draft?.film.name).toBe('Draft');
        expect(store.getState().history.film).toBe(film);

        finishDraft(false);
        expect(store.getState().draft).toBeUndefined();
        expect(store.getState().history.film).toBe(film);

        tryEdits([{ type: 'rename', name: 'Kept' }]);
        finishDraft(true);
        expect(store.getState().history.film.name).toBe('Kept');
      });

      it('should keep the playhead and the selection valid', () => {
        const { seek, select, edit } = store.getState();

        seek(190);
        select({ kind: 'clip', id: 'clip-2' });
        edit([{ type: 'removeClip', clip: 'clip-1' }]);
        expect(store.getState()).toMatchObject({
          frame: 100,
          selection: { id: 'clip-2' },
        });

        edit([{ type: 'removeClip', clip: 'clip-2' }]);
        expect(store.getState().frame).toBe(0);
        expect(store.getState().selection).toBeUndefined();
      });
    });

    describe('looking at the film', () => {
      it('should keep the playhead inside the film', () => {
        store.getState().seek(-5);
        expect(store.getState().frame).toBe(0);
        store.getState().seek(999);
        expect(store.getState().frame).toBe(200);
      });

      it('should play again from the start after the end', () => {
        const { seek, setPlaying } = store.getState();

        seek(200);
        setPlaying(true);
        expect(store.getState()).toMatchObject({ isPlaying: true, frame: 0 });

        seek(50);
        setPlaying(false);
        expect(store.getState()).toMatchObject({ isPlaying: false, frame: 50 });
      });

      it('should not play an empty film', () => {
        const empty = createSessionStore(
          { id: 'Empty', film: createFilm('Empty') },
          bridge,
        );

        empty.getState().setPlaying(true);

        expect(empty.getState().isPlaying).toBe(false);
      });

      it('should play a part of the film until it ends', async () => {
        const { playSpan, setPlaying } = store.getState();
        const onEnd = vi.fn();
        const playing = playSpan({ start: 20, end: 60 }).then(onEnd);

        expect(store.getState()).toMatchObject({
          frame: 20,
          isPlaying: true,
          stopAt: 60,
        });

        // news about anything else does not end it
        store.getState().seek(40);
        await Promise.resolve();
        expect(onEnd).not.toHaveBeenCalled();

        setPlaying(false);
        await playing;

        expect(onEnd).toHaveBeenCalledOnce();
        expect(store.getState().stopAt).toBeUndefined();
      });

      it('should not wait for a part without frames', async () => {
        await store.getState().playSpan({ start: 60, end: 60 });

        expect(store.getState().isPlaying).toBe(false);
      });

      it('should open a screen for a line and stop what plays', () => {
        const { setPlaying, openWorkspace } = store.getState();

        setPlaying(true);
        openWorkspace('record', 'line-2');
        openWorkspace('edit');

        expect(store.getState()).toMatchObject({
          workspace: 'edit',
          line: 'line-2',
          isPlaying: false,
        });
      });

      it('should limit the size of the timeline', () => {
        store.getState().setScale(9999);
        expect(store.getState().scale).toBe(240);
        store.getState().setScale(0);
        expect(store.getState().scale).toBe(1);
      });
    });

    describe('bringing files in', () => {
      it('should prepare what the film already uses', async () => {
        const stop = store.getState().connect();

        announce('previewProgress', { key: 'talk', share: 0.5 });
        expect(store.getState().previews.talk).toBe(0.5);

        await vi.waitFor(() =>
          expect(store.getState().previews).toEqual({
            talk: 1,
            screen: 1,
            song: 1,
          }),
        );
        // late news does not take back that it is ready
        announce('previewProgress', { key: 'talk', share: 1 });
        expect(store.getState().previews.talk).toBe(1);
        expect(store.getState().levels.talk).toEqual(levels);
        expect(store.getState().levels.screen).toBeUndefined();

        stop();
        expect(listeners.has('previewProgress')).toBe(false);
      });

      it('should add chosen files once', async () => {
        await store.getState().chooseFootage();
        await store.getState().importFiles(['/new.mov']);

        const { history, importing } = store.getState();

        expect(history.film.sources.map(({ key }) => key)).toEqual([
          'talk',
          'screen',
          'song',
          'new',
        ]);
        expect(importing).toEqual([]);
      });

      it('should tell what went wrong with a file', async () => {
        bridge.readFootage.mockRejectedValueOnce(
          new Error(
            "Error invoking remote method 'eddy:readFootage': Error: no picture",
          ),
        );
        await store.getState().importFiles(['/broken.mov']);
        expect(store.getState().notice).toBe('no picture');

        bridge.preparePreview.mockRejectedValueOnce(new Error('no room left'));
        await store.getState().importFiles(['/new.mov']);
        await vi.waitFor(() =>
          expect(store.getState().notice).toBe('no room left'),
        );

        bridge.chooseFootage.mockRejectedValueOnce(new Error('no window'));
        await store.getState().chooseFootage();
        expect(store.getState().notice).toBe('no window');
      });
    });

    describe('filling the film', () => {
      it('should put a source at the nearest cut of the main lane', () => {
        store.getState().addToFilm('source-2', { track: 'face', frame: 60 });

        const { clips } = store.getState().history.film;

        expect(clips.map(({ source }) => source)).toEqual([
          'source-1',
          'source-2',
          'source-1',
        ]);
        expect(clips[1]).toMatchObject({ in: 0, out: 600 });
      });

      it('should put a source on a layer at the playhead', () => {
        store.getState().seek(120);
        store.getState().addToFilm('source-3', { track: 'music-1' });

        expect(store.getState().history.film.pieces).toEqual([
          {
            id: 'piece-1',
            clip: 'clip-2',
            at: 320,
            track: 'music-1',
            source: 'source-3',
            in: 0,
            length: 5400,
          },
        ]);
      });

      it('should show a still picture for five seconds', () => {
        const image = { ...footage, kind: 'image', frames: undefined } as const;

        store.getState().edit([{ type: 'addSource', source: image }]);
        store.getState().addToFilm('source-4', { track: 'screen-1' });
        store.getState().addToFilm('source-4', { track: 'face' });

        const { pieces, clips } = store.getState().history.film;

        expect(pieces[0]?.length).toBe(150);
        expect(clips[0]?.out).toBe(150);
      });

      it('should ask for a clip before other layers', () => {
        const empty = createSessionStore(
          {
            id: 'Empty',
            film: applyEdit(createFilm('Empty'), {
              type: 'addSource',
              source: footage,
            }),
          },
          bridge,
        );

        empty.getState().addToFilm('source-1', { track: 'screen-1' });

        expect(empty.getState().notice).toContain('Face layer first');
      });

      it('should cut the pauses that the film shows', async () => {
        const { importFiles, addToFilm, edit, cutPauses } = store.getState();

        edit([
          { type: 'removeClip', clip: 'clip-1' },
          { type: 'removeClip', clip: 'clip-2' },
        ]);
        await importFiles(['/new.mov']);
        await vi.waitFor(() =>
          expect(store.getState().levels.new).toBeDefined(),
        );
        addToFilm('source-4', { track: 'face' });
        cutPauses();

        const { film: cut, ...history } = store.getState().history;

        expect(cut.clips).toMatchObject([
          { in: 0, out: 36 },
          { in: 86, out: 120 },
        ]);
        expect(history.done.at(-1)?.label).toBe('Cut a pause');

        cutPauses();
        expect(store.getState().notice).toBe(
          'There are no pauses left to cut.',
        );
      });

      it('should count several pauses', () => {
        store.setState({
          levels: {
            talk: new Uint8Array(3000)
              .fill(200)
              .fill(20, 400, 600)
              .fill(20, 1100, 1250),
          },
        });
        store.getState().cutPauses();

        expect(store.getState().history.done.at(-1)?.label).toBe(
          'Cut 2 pauses',
        );
      });
    });

    describe('exporting', () => {
      it('should follow the export to its file', async () => {
        const exporting = store.getState().exportFilm();

        announce('exportProgress', { share: 0.5 });
        expect(store.getState().exporting).toEqual({
          status: 'running',
          share: 0.5,
        });

        await exporting;
        expect(store.getState().exporting).toEqual({
          status: 'done',
          path: '/film.mp4',
        });
        expect(listeners.has('exportProgress')).toBe(false);

        store.getState().closeExport();
        expect(store.getState().exporting).toBeUndefined();
      });

      it('should tell why it failed', async () => {
        bridge.exportFilm.mockRejectedValueOnce(new Error('no room left'));
        await store.getState().exportFilm();

        expect(store.getState().exporting).toEqual({
          status: 'failed',
          reason: 'no room left',
        });
      });

      it('should stay closed after the person stopped it', async () => {
        const { promise, reject } = Promise.withResolvers<string>();

        bridge.exportFilm.mockReturnValueOnce(promise);

        const exporting = store.getState().exportFilm();

        await store.getState().cancelExport();
        announce('exportProgress', { share: 0.6 });
        reject(new Error('aborted'));
        await exporting;

        expect(bridge.cancelExport).toHaveBeenCalledOnce();
        expect(store.getState().exporting).toBeUndefined();
      });
    });
  });

  describe('fn:splitAtPlayhead', () => {
    it('should split the clip that is shown', () => {
      store.getState().seek(40);
      splitAtPlayhead(store);

      expect(store.getState().history.film.clips).toMatchObject([
        { in: 100, out: 140 },
        { in: 140, out: 200 },
        { in: 300, out: 400 },
      ]);
    });

    it('should do nothing in an empty film', () => {
      const empty = createSessionStore(
        { id: 'Empty', film: createFilm('Empty') },
        bridge,
      );

      splitAtPlayhead(empty);

      expect(empty.getState().history.done).toEqual([]);
    });
  });

  describe('recordings', () => {
    const recorded = { path: '/new.mov' };

    beforeEach(() => {
      // one second of the room, two of speech and one of the room
      vi.mocked(fetch).mockResolvedValue(
        new Response(new Uint8Array(400).fill(20).fill(200, 100, 300)),
      );
      store
        .getState()
        .edit([{ type: 'addLines', lines: [{ text: 'Now it takes one.' }] }]);
    });

    it('should save a take with its screen and put it in the film', async () => {
      const { saveTake, keepTake } = store.getState();

      bridge.readFootage.mockResolvedValueOnce({ ...footage, key: 'camera' });

      const saved = await saveTake({
        ...recorded,
        line: 'line-1',
        screen: '/new screen.mov',
      });

      expect(saved).toEqual({
        source: 'source-5',
        take: 'take-1',
        in: 26,
        out: 96,
      });
      expect(store.getState().history.film.takes).toEqual([
        {
          id: 'take-1',
          line: 'line-1',
          source: 'source-5',
          in: 26,
          out: 96,
          screen: { source: 'source-4', shift: 0 },
          text: 'Now it takes one.',
        },
      ]);

      keepTake(saved);

      const { clips, pieces } = store.getState().history.film;

      expect(clips.at(-1)).toMatchObject({ source: 'source-5', in: 26 });
      expect(pieces).toMatchObject([{ source: 'source-4', in: 26 }]);
    });

    it('should save and use a recording that belongs to no line', async () => {
      const saved = await store.getState().saveTake(recorded);

      expect(saved).toMatchObject({ source: 'source-4', in: 26, out: 96 });
      expect(store.getState().history.film.takes).toEqual([]);
      expect(getKeepEdits(saved)).toEqual([
        { type: 'addClips', clips: [{ source: 'source-4', in: 26, out: 96 }] },
      ]);
    });

    it('should use the whole recording when its sound cannot be read', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('gone'));

      expect(await store.getState().saveTake(recorded)).toMatchObject({
        in: 0,
        out: 120,
      });
    });
  });

  describe('fn:removeSelection', () => {
    it.each([
      ['clip', 'clip-1', 'clips'],
      ['track', 'screen-1', 'tracks'],
      ['piece', 'piece-1', 'pieces'],
      ['zoom', 'zoom-1', 'zooms'],
    ] as const)('should remove a %s', (kind, id, list) => {
      const { addToFilm, edit, select } = store.getState();

      addToFilm('source-3', { track: 'music-1' });
      edit([
        {
          type: 'addZoom',
          zoom: { clip: 'clip-2', at: 300, length: 9, scale: 2, x: 0, y: 0 },
        },
      ]);
      select({ kind, id });
      removeSelection(store);

      const items: Array<{ id: string }> = store.getState().history.film[list];

      expect(items.map((item) => item.id)).not.toContain(id);
      expect(store.getState().selection).toBeUndefined();
    });

    it('should turn a transition into a straight cut', () => {
      const { edit, select } = store.getState();

      edit([
        { type: 'setJoin', clip: 'clip-2', join: { kind: 'blur', frames: 9 } },
      ]);
      select({ kind: 'join', id: 'clip-2' });
      removeSelection(store);

      expect(store.getState().history.film.clips[1]?.join).toBeUndefined();
    });

    it('should do nothing without a selection', () => {
      removeSelection(store);

      expect(store.getState().history.film).toBe(film);
    });
  });

  describe('fn:stepToCut', () => {
    it('should go from cut to cut and stay at the ends', () => {
      const visit = (direction: -1 | 1): number => {
        stepToCut(store, direction);

        return store.getState().frame;
      };

      expect([visit(1), visit(1), visit(1)]).toEqual([100, 200, 200]);
      expect([visit(-1), visit(-1), visit(-1)]).toEqual([100, 0, 0]);
    });
  });
});
