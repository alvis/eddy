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
  systemPreferences,
} from 'electron';

import {
  CALL_NAMES,
  getChannel,
  KEY_PAGES,
  MEDIA_SCHEME,
  PROMPTER_WINDOW,
} from '#bridge';
import { WordModel } from '#listening';

import createWordWorker from '../listening/word-worker?nodeWorker';

import { Accounts } from './accounts';
import { getConfigPath, readConfig } from './config';
import { respondWithPreview } from './media-response';
import { captureScreens } from './screens';
import { createStudio } from './studio';

import type { StudioParams } from './studio';

const WINDOW_SIZE = {
  width: 1512,
  height: 860,
  minWidth: 1180,
  minHeight: 720,
};

/** window with nothing but text, which can be laid over a call */
const PROMPTER_OPTIONS = {
  frame: false,
  transparent: true,
  hasShadow: false,
  minWidth: 320,
  minHeight: 160,
};

/** folders of tools that apps started from the Finder do not see */
const MAC_TOOL_PATHS = ['/opt/homebrew/bin', '/usr/local/bin'];

/** what a page may ask for: devices, screens, and a display that stays on */
const PERMISSIONS = new Set(['media', 'display-capture', 'screen-wake-lock']);

/** opens the window of the app */
async function openWindow(): Promise<void> {
  const window = new BrowserWindow({
    ...WINDOW_SIZE,
    backgroundColor: '#0c0c0d',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/preload.cjs'),
      sandbox: true,
      // the text follows the voice while a call covers the window
      backgroundThrottling: false,
    },
  });
  const address = process.env.ELECTRON_RENDERER_URL;

  // the window shows nothing but the app itself, and its text beside it
  window.webContents.setWindowOpenHandler(({ frameName, url }) => {
    if (frameName === PROMPTER_WINDOW) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: PROMPTER_OPTIONS,
      };
    }

    if (Object.values(KEY_PAGES).includes(url)) {
      void shell.openExternal(url);
    }

    return { action: 'deny' };
  });
  window.webContents.on('did-create-window', (prompter) => {
    // stays above a call that fills the screen, and out of what is shared there
    prompter.setAlwaysOnTop(true, 'screen-saver');
    prompter.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    prompter.setContentProtection(true);
  });
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  await (address
    ? window.loadURL(address)
    : window.loadFile(join(import.meta.dirname, '../renderer/index.html')));
}

/**
 * sends news to every window
 * @param name kind of news
 * @param event what happened
 */
const announce: StudioParams['announce'] = (name, event) => {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(getChannel(name), event);
  }
};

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
    wordModel: new WordModel({
      directory: join(directory, 'models'),
      createWorker: createWordWorker,
      onProgress: (share) => {
        announce('wordModelProgress', { share });
      },
    }),
    platform: process.platform,
    system: {
      chooseFootage: async () => {
        const { filePaths } = await dialog.showOpenDialog({
          properties: ['openFile', 'multiSelections'],
        });

        return filePaths;
      },
      showFile: async (path) => {
        shell.showItemInFolder(path);
      },
      ...captureScreens(),
      allowDevice: async (device) =>
        // only a Mac asks the person, once for each app
        process.platform !== 'darwin' ||
        (await systemPreferences.askForMediaAccess(device)),
    },
    announce,
  });

  for (const name of CALL_NAMES) {
    ipcMain.handle(getChannel(name), async (_, ...args: unknown[]) =>
      (studio[name] as (...values: unknown[]) => Promise<unknown>)(...args),
    );
  }

  // the window records and nothing else, so everything else is refused
  session.defaultSession.setPermissionRequestHandler(
    (_, permission, answer) => {
      answer(PERMISSIONS.has(permission));
    },
  );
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
