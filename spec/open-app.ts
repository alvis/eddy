import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { _electron as electron } from 'playwright';

import type { ElectronApplication, Page } from 'playwright';

/** app that runs with folders of its own */
export interface OpenedApp {
  app: ElectronApplication;
  page: Page;
  /** folder for everything that a test writes */
  root: string;
  /** folder with a folder for each film */
  films: string;
}

/**
 * starts the built app without any film
 * @param switches further switches of the browser in it
 * @param prepare puts files in the folder of the app before it starts
 * @returns app with its first window
 */
export async function openApp(
  switches: string[] = [],
  prepare?: (profile: string) => Promise<void>,
): Promise<OpenedApp> {
  const root = await mkdtemp(join(tmpdir(), 'eddy-app-'));
  const films = join(root, 'films');
  const profile = join(root, 'profile');

  await mkdir(profile);
  await writeFile(
    join(profile, 'eddy.toml'),
    `[files]\nfilms = ${JSON.stringify(films)}\n\n[export]\nencoder = "software"\n`,
  );

  await prepare?.(profile);

  const app = await electron.launch({
    args: [
      `--user-data-dir=${profile}`,
      // containers and hosted machines do not allow its sandbox
      ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
      ...switches,
      '.',
    ],
  });
  const page = await app.firstWindow();

  page.setDefaultTimeout(20_000);

  return { app, page, root, films };
}
