import { vi } from 'vitest';

import type { StudioBridge, StudioEvents } from '#bridge';

/** one second of speech, two of silence and one of speech, in hundredths */
export const levels = new Uint8Array(400).fill(200).fill(20, 100, 300);

/** parts of the window that follow the news */
export const listeners = new Map<string, (event: never) => void>();

/** file that is imported */
export const footage = {
  key: 'new',
  name: 'new.mov',
  path: '/new.mov',
  kind: 'video',
  frames: 120,
  hasSound: true,
} as const;

/** imitates the desktop side */
export const bridge = {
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

/**
 * sends news from the desktop side
 * @param name what the news is about
 * @param event the news
 */
export function announce<Name extends keyof StudioEvents>(
  name: Name,
  event: StudioEvents[Name],
): void {
  listeners.get(name)?.(event as never);
}
