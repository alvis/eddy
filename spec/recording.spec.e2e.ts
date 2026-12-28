import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runTool } from '#media';

import { openApp } from './open-app';

import type { OpenedApp } from './open-app';

/** samples in a second that are compared */
const SAMPLE_RATE = 8000;

/** time by which two files may differ, less than one picture */
const TOLERANCE_SECONDS = 0.03;

const context = {} as OpenedApp;

const listRecordings = async (): Promise<string[]> =>
  (await readdir(join(context.films, 'Launch', 'Recordings'))).toSorted();

/**
 * finds the first loud sound in a recording
 * @param name name of the file
 * @returns time in seconds
 */
const findBeep = async (name: string): Promise<number> => {
  const { stdout } = await runTool('ffmpeg', [
    '-i',
    join(context.films, 'Launch', 'Recordings', name),
    '-f',
    's8',
    '-ac',
    '1',
    '-ar',
    String(SAMPLE_RATE),
    '-',
  ]);
  const samples = new Int8Array(stdout);

  return samples.findIndex((sample) => Math.abs(sample) > 10) / SAMPLE_RATE;
};

const readStreams = async (name: string): Promise<string[]> => {
  const { stdout } = await runTool('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_type',
    '-of',
    'csv=p=0',
    join(context.films, 'Launch', 'Recordings', name),
  ]);

  return stdout.toString().trim().split('\n').toSorted();
};

// reads for some time and stops before the end of the line
const record = async (): Promise<void> => {
  const { page } = context;

  // camera, microphone and screen are open once it can be pressed
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Record', exact: true, disabled: false })
    .waitFor();
  await page.keyboard.press(' ');
  // the clip before the line or the numbers are skipped
  await page.getByRole('button', { name: 'Start now' }).waitFor();
  await page.keyboard.press(' ');
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor();
  await page
    .getByRole('timer', { name: 'Length of the recording' })
    .getByText('0:02')
    .waitFor();
  await page.keyboard.press(' ');
  await page.getByRole('region', { name: 'Your take' }).waitFor();
};

beforeAll(async () => {
  // a camera that shows a ball and a microphone that beeps
  Object.assign(context, await openApp(['--use-fake-device-for-media-stream']));

  const { page } = context;

  await page.getByLabel('What are you making?').fill('Launch');
  await page.getByRole('button', { name: 'New film' }).click();
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page
    .getByLabel('New lines')
    .fill('Every week I lost a morning.\nNow it takes one message.');
  await page.getByRole('button', { name: 'Add 2 lines' }).click();
  await page.getByLabel('Camera picture').waitFor();
});

afterAll(async () => {
  await context.app.close();
});

describe('recording', () => {
  it('should record a line with its screen and use it in the film', async () => {
    const { page } = context;

    await page.getByRole('switch', { name: 'Also record a screen' }).click();
    await page
      .getByRole('region', { name: 'Choose a screen' })
      .getByRole('button', { name: /Whole screen$/ })
      .first()
      .click();
    await record();

    const [face, screen] = await listRecordings();

    expect([face, screen]).toEqual([
      'Line 1, take 1, screen.mov',
      'Line 1, take 1.mov',
    ]);
    expect(await readStreams(face!)).toEqual(['audio', 'video']);
    expect(await readStreams(screen!)).toEqual(['audio', 'video']);
    // the same beep at the same time shows that the pictures fit together
    expect(
      Math.abs((await findBeep(face!)) - (await findBeep(screen!))),
    ).toBeLessThan(TOLERANCE_SECONDS);

    await page.keyboard.press('Enter');
    await page.getByText('1 to record').waitFor();
    await page.getByRole('switch', { name: /^Also records/ }).click();
  });

  it('should record a voice without a camera', async () => {
    const { page } = context;

    await page.getByRole('button', { name: 'Voice only' }).click();
    await page.getByRole('img', { name: 'Sound' }).waitFor();
    await record();

    expect(await readStreams('Line 2, take 1.wav')).toEqual(['audio']);

    await page.keyboard.press('Enter');
    await page.getByText('All recorded').waitFor();
  });

  it('should show the text above all other windows during a talk', async () => {
    const { app, page } = context;
    const count = (await listRecordings()).length;

    await page.getByRole('button', { name: 'Live talk' }).click();
    await page.getByRole('button', { name: 'More settings' }).click();

    const opening = app.waitForEvent('window');

    await page.getByRole('switch', { name: 'Text in its own window' }).click();

    const prompter = await opening;

    await prompter.getByText('morning').waitFor();
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .map((window) => window.isAlwaysOnTop())
          .toSorted(),
      ),
    ).toEqual([false, true]);

    await prompter.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('button', { name: 'Start now' }).click();
    await prompter.getByRole('button', { name: 'Stop' }).click();
    await prompter.getByRole('button', { name: 'Close this window' }).click();
    await page
      .getByRole('switch', { name: 'Text in its own window', checked: false })
      .waitFor();

    expect(await listRecordings()).toHaveLength(count);
  });

  it('should let the person choose between the takes of a line', async () => {
    const { page } = context;

    await page.getByRole('button', { name: 'One line' }).click();
    await page.getByRole('button', { name: /^Line 1/ }).click();
    await page.getByLabel('Camera picture').waitFor();
    await record();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('button', { name: /^Clip 1,/ }).click();

    const second = page.getByRole('button', { name: /Take 2/, pressed: false });

    await second.click();
    await page.getByRole('button', { name: /Take 2/, pressed: true }).waitFor();
    await page.getByRole('button', { name: 'Record again' }).click();
    await page.getByRole('button', { name: /^Line 1\s*2 takes/ }).waitFor();
  });
});
