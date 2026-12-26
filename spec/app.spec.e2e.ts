import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { _electron as electron } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { runTool } from '#media';

import type { ElectronApplication, Page } from 'playwright';

const RATE = 30;
const COLUMNS = 10;
const CODE_HEIGHT = 1 / 3;

const footage = inject('footage');
const root = await mkdtemp(join(tmpdir(), 'eddy-app-'));
const films = join(root, 'films');
const context = {} as { app: ElectronApplication; page: Page };

/**
 * reads the number that the footage writes into every frame
 * @param path picture or video
 * @param frame frame of a video
 * @returns frame of the footage
 */
const readCode = async (path: string, frame = 0): Promise<number> => {
  const { stdout } = await runTool('ffmpeg', [
    '-i',
    path,
    '-vf',
    String.raw`select=eq(n\,${frame}),scale=${COLUMNS * 9}:90`,
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    '-',
  ]);

  return Array.from({ length: COLUMNS }, (_, bit) =>
    stdout[90 * CODE_HEIGHT * COLUMNS * 9 + bit * 9 + 4]! > 125 ? 2 ** bit : 0,
  ).reduce((sum, value) => sum + value, 0);
};

const readPosition = async (): Promise<number> => {
  const text = await context.page.getByLabel('Position').textContent();
  const [minutes, seconds, frames] = text!.split(/[:.]/).map(Number);

  return (minutes! * 60 + seconds!) * RATE + frames!;
};

/**
 * waits until the picture in the window shows a frame of the footage
 * @param frame frame that it has to show
 */
const expectPicture = async (frame: number): Promise<void> => {
  const path = join(root, 'picture.png');
  const picture = context.page.getByRole('group', { name: 'Picture' });

  // a found frame takes a moment until it is on the screen
  await expect
    .poll(
      async () => {
        await picture.screenshot({ path });

        return readCode(path);
      },
      { timeout: 2000 },
    )
    .toBe(frame);
};

const press = async (...keys: string[]): Promise<void> => {
  for (const key of keys) {
    await context.page.keyboard.press(key);
  }
};

beforeAll(async () => {
  const profile = join(root, 'profile');

  await mkdir(profile);
  await writeFile(
    join(profile, 'eddy.toml'),
    `[files]\nfilms = ${JSON.stringify(films)}\n\n[export]\nencoder = "software"\n`,
  );

  context.app = await electron.launch({
    args: [
      `--user-data-dir=${profile}`,
      // containers and hosted machines do not allow its sandbox
      ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
      '.',
    ],
  });
  context.page = await context.app.firstWindow();
  context.page.setDefaultTimeout(20_000);
});

afterAll(async () => {
  await context.app.close();
});

describe('app', () => {
  it('should export the same frames that it shows', async () => {
    const { app, page } = context;
    const problems: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') {
        problems.push(message.text());
      }
    });
    page.on('pageerror', ({ message }) => {
      problems.push(message);
    });

    // a new film with one recording
    await page.getByLabel('What are you making?').fill('Whole way');
    await page.getByRole('button', { name: 'New film' }).click();
    await app.evaluate(
      ({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [path],
        });
      },
      join(footage, 'talk.mp4'),
    );
    await page.getByRole('button', { name: 'Import files' }).click();
    await page
      .getByRole('listitem')
      .getByRole('button', { name: 'Face', exact: true })
      .click();

    // removes the frames from 40 to 73, and all of them from 100 on
    await press('Home', ...Array<string>(4).fill('Shift+ArrowRight'), 's');
    await press(...Array<string>(3).fill('Shift+ArrowRight'));
    await press('ArrowRight', 'ArrowRight', 'ArrowRight', 's');
    await page.getByRole('button', { name: /^Clip 2,/ }).click();
    await press('Delete', 'Home', 'ArrowDown');
    await press(...Array<string>(2).fill('Shift+ArrowRight'));
    await press(...Array<string>(7).fill('ArrowRight'), 's');
    await page.getByRole('button', { name: /^Clip 3,/ }).click();
    await press('Delete', 'Home');

    // what the window shows, before and after the cut
    await expectPicture(0);
    await press('ArrowDown', 'ArrowLeft');
    expect(await readPosition()).toBe(39);
    await expectPicture(39);
    await press('ArrowRight');
    await expectPicture(73);

    // plays over the cut and stops on the frame it says
    for (const end of ['0:01.12', '0:01.18', '0:01.24']) {
      await press('Home', ' ');
      await page.waitForFunction(
        (text) =>
          document.querySelector('[aria-label="Position"]')!.textContent >=
          text,
        end,
      );
      await press(' ');

      const position = await readPosition();

      expect(position).toBeGreaterThan(40);
      await expectPicture(position + 33);
      expect(await readPosition()).toBe(position);
    }

    // the file has the same frames
    await page.getByRole('button', { name: 'Export' }).click();
    await page.getByRole('dialog', { name: 'Your film is ready' }).waitFor();

    const [name] = (await readdir(films, { recursive: true })).filter((file) =>
      file.endsWith('.mp4'),
    );
    const film = join(films, name!);

    expect({
      0: await readCode(film, 0),
      39: await readCode(film, 39),
      40: await readCode(film, 40),
      66: await readCode(film, 66),
    }).toEqual({ 0: 0, 39: 39, 40: 73, 66: 99 });
    expect(problems).toEqual([]);
  });
});
