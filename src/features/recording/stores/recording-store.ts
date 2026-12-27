import { createStore } from 'zustand/vanilla';

import { CAPTURE } from '../capture';
import { openPopup } from '../prompter/popup';

import { Desk } from './desk';
import { Reader } from './reader';
import { Reading } from './reading';
import { readSettings, writeSettings } from './settings';

import type { SessionStore } from '#session';

import type { Capture } from '../capture';

import type { RecordingActions, RecordingStore } from './state';

/** what the actions work with */
export interface DeskTools {
  get: RecordingStore['getState'];
  set: RecordingStore['setState'];
  /** store of the open film */
  session: SessionStore;
  capture: Capture;
  reader: Reader;
}

/**
 * creates the store of the recording desk
 * @param session store of the open film
 * @param capture way to cameras and microphones
 * @returns store with everything the desk shows and does
 */
export function createRecordingStore(
  session: SessionStore,
  capture: Capture = CAPTURE,
): RecordingStore {
  return createStore((set, get, store) => {
    const reader = new Reader(session, store);
    const tools: DeskTools = { get, set, session, capture, reader };
    const reading = new Reading(tools);
    const desk = new Desk(tools, (loudness, seconds) => {
      reading.measure(loudness, seconds);
    });

    return {
      ...readSettings(),
      devices: { cameras: [], microphones: [] },
      phase: 'idle',
      count: 0,
      seconds: 0,
      position: 0,
      moments: [],
      verdict: 'calm',
      remarks: [],
      ...createSettingsActions(tools, desk),
      connect: () => desk.connect(),
      open: async () => desk.open(),
      offerScreens: async () => desk.offerScreens(),
      recordScreen: async (choice) => desk.record(choice),
      chooseLine: async (line) => reading.choose(line),
      editLine: (editing) => {
        set({ editing });
      },
      setApart: (isApart) => {
        get().popup?.close();
        set({
          popup: isApart
            ? openPopup(() => {
                set({ popup: undefined });
              })
            : undefined,
        });
      },
      start: async () => reading.start(),
      stop: async () => reading.stop(),
      press: async () => reading.press(),
      cancel: async () => reading.cancel(),
      keep: async () => reading.keep(),
      replay: async () => reading.replay(),
      move: (words) => {
        reader.move(words);
      },
    };
  });
}

/**
 * creates the actions that change what is remembered
 * @param tools what the actions work with
 * @param desk devices that the settings are about
 * @returns actions of the store
 */
function createSettingsActions(
  tools: DeskTools,
  desk: Desk,
): Pick<RecordingActions, 'changeSettings' | 'saveSetup'> {
  const { get, set } = tools;

  return {
    changeSettings: (change) => {
      const { settings: before, setups } = get();
      const settings = { ...before, ...change };

      set({ settings });
      writeSettings({ settings, setups });

      if (!(
        settings.kind !== before.kind ||
        settings.camera !== before.camera ||
        settings.microphone !== before.microphone
      )) {
        return;
      }

      set({ phase: 'idle', saved: undefined, position: 0, seconds: 0 });
      void desk.open();
    },
    saveSetup: (name) => {
      const { settings, setups } = get();
      const others = setups.filter((setup) => setup.name !== name);
      const remembered = { settings, setups: [...others, { name, settings }] };

      set(remembered);
      writeSettings(remembered);
    },
  };
}
