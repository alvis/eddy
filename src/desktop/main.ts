/* v8 ignore file -- wires the parts to Electron, tested by running the app */
import { join } from 'node:path';

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  protocol,
  safeStorage,
  session,
  shell,
} from 'electron';

import { CALL_NAMES, getChannel, MEDIA_SCHEME } from '#bridge';

import { Accounts } from './accounts';
import { getConfigPath, readConfig } from './config';
import { respondWithPreview } from './media-response';
import { createStudio } from './studio';

const WINDOW_SIZE = {
  width: 1512,
  height: 860,
  minWidth: 1180,
  minHeight: 720,
};

/** folders of tools that apps started from the Finder do not see */
const MAC_TOOL_PATHS = ['/opt/homebrew/bin', '/usr/local/bin'];

/** opens the window of the app */
async function openWindow(): Promise<void> {
  const window = new BrowserWindow({
    ...WINDOW_SIZE,
    backgroundColor: '#0c0c0d',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/preload.cjs'),
      sandbox: true,
    },
  });
  const address = process.env.ELECTRON_RENDERER_URL;

  // the window shows nothing but the app itself
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  await (address
    ? window.loadURL(address)
    : window.loadFile(join(import.meta.dirname, '../renderer/index.html')));
}

/** connects the calls of the window */
async function connectWindow(): Promise<void> {
  const directory = app.getPath('userData');
  const previews = join(directory, 'previews');
  const studio = createStudio({
    config: await readConfig(getConfigPath(directory)),
    directory,
    previews,
    accounts: new Accounts({
      path: join(directory, 'accounts.json'),
      environment: process.env,
      vault: {
        encrypt: async (text) => safeStorage.encryptStringAsync(text),
        decrypt: async (secret) =>
          (await safeStorage.decryptStringAsync(secret)).result,
      },
    }),
    platform: process.platform,
    chooseFootage: async () => {
      const { filePaths } = await dialog.showOpenDialog({
        properties: ['openFile', 'multiSelections'],
      });

      return filePaths;
    },
    showFile: async (path) => {
      shell.showItemInFolder(path);
    },
    announce: (name, event) => {
      for (const window of BrowserWindow.getAllWindows()) {
        window.webContents.send(getChannel(name), event);
      }
    },
  });

  for (const name of CALL_NAMES) {
    ipcMain.handle(getChannel(name), async (_, ...args: unknown[]) =>
      (studio[name] as (...values: unknown[]) => Promise<unknown>)(...args),
    );
  }

  // its dictionaries would be downloaded from another company
  session.defaultSession.setSpellCheckerEnabled(false);

  protocol.handle(MEDIA_SCHEME, (request) =>
    respondWithPreview(request, previews),
  );
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: MEDIA_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      stream: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

if (process.platform === 'darwin') {
  process.env.PATH = [process.env.PATH, ...MAC_TOOL_PATHS].join(':');
}

app.on('window-all-closed', () => {
  app.quit();
});

// Electron is only ready once this file has run, so nothing may wait for it here
void app.whenReady().then(connectWindow).then(openWindow);
