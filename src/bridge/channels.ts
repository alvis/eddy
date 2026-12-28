import type { StudioApi } from './api';

/** calls the window may make, checked to be complete */
const CALLS = {
  listFilms: true,
  createFilm: true,
  openFilm: true,
  saveFilm: true,
  chooseFootage: true,
  readFootage: true,
  preparePreview: true,
  exportFilm: true,
  cancelExport: true,
  allowDevice: true,
  listScreens: true,
  chooseScreen: true,
  startRecording: true,
  writeRecording: true,
  finishRecording: true,
  rescueRecordings: true,
  startListening: true,
  sendSound: true,
  stopListening: true,
  showFile: true,
  listAccounts: true,
  connectAccount: true,
  disconnectAccount: true,
  readSpending: true,
  openTranscript: true,
  transcribe: true,
  cancelTranscribe: true,
  askAboutFootage: true,
  think: true,
  cancelThink: true,
  openTalk: true,
  saveTalk: true,
  readPreferences: true,
  savePreferences: true,
} satisfies Record<keyof StudioApi, true>;

/** names of all calls */
export const CALL_NAMES = Object.keys(CALLS) as Array<keyof StudioApi>;

/** scheme of the addresses that preview files are loaded from */
export const MEDIA_SCHEME = 'eddy-media';

/** name of the window that only shows the text to read */
export const PROMPTER_WINDOW = 'eddy-prompter';

/**
 * names the channel a call or news travels on
 * @param name call or news
 * @returns channel of the window and the desktop side
 */
export function getChannel(name: string): string {
  return `eddy:${name}`;
}

/**
 * writes the address of a preview file
 * @param key fingerprint of the source
 * @param file name of the file
 * @returns address the window can load
 */
export function getPreviewUrl(key: string, file: string): string {
  return `${MEDIA_SCHEME}://preview/${key}/${file}`;
}
