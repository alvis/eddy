import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, inject, it, onTestFinished } from 'vitest';

import { WORD_MODEL } from '#listening';
import { runTool } from '#media';

import { openApp } from './open-app';
import {
  answerAsClaude,
  answerAsOpenAI,
  fakeServices,
} from './services/fake-service';

import type { FakeAnswer, FakeRequest } from './services/fake-service';

const footage = inject('footage');

/** what is said in each part of the recording, one after the other */
const SPOKEN = [
  'Every week I lost [um] a morning to finding meetings.',
  'Slot finds the time in one message.',
];

/**
 * makes a recording in which somebody speaks twice
 * @param directory folder for the file
 * @returns path of the file
 */
const makeRecording = async (directory: string): Promise<string> => {
  const path = join(directory, 'Monday take.mp4');

  const inputs = ['talk.mp4', 'voice.wav'].flatMap((file) => [
    '-i',
    join(footage, file),
  ]);
  const choices = ['-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-shortest'];

  await runTool('ffmpeg', [...inputs, ...choices, path]);

  return path;
};

/**
 * keeps the app from loading its large model, as if the computer was offline
 * @param profile folder of the app
 */
const goWithoutModel = async (profile: string): Promise<void> => {
  const folder = join(profile, 'models', WORD_MODEL.version);

  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'model.onnx'), '');
  await writeFile(join(folder, 'vocabulary.json'), '');
};

/**
 * writes down the recording the way Astra does
 * @param request sounds and pictures
 * @returns text of each part it was asked about
 */
const listen = (request: FakeRequest): FakeAnswer => {
  const parts =
    JSON.stringify(request.body.input).match(/Sound, part \d+/g) ?? [];

  return {
    json: answerAsOpenAI({
      language: 'en',
      parts: parts.map((_, part) => ({ part, text: SPOKEN[part] ?? '' })),
      scenes: [{ start: 0, end: 20, seen: 'A person sits at a desk.' }],
    }),
  };
};

/** steps of Eddy, one for each request */
const STEPS = [
  answerAsClaude([{ type: 'tool_use', id: 'a', name: 'read_film', input: {} }]),
  answerAsClaude([
    { type: 'thinking', thinking: 'The beginning can be shorter.' },
    {
      type: 'tool_use',
      id: 'b',
      name: 'cut_words',
      input: {
        reason: 'It says the same in fewer words.',
        phrases: [
          { recording: 'source-1', word: 7, text: 'to finding meetings.' },
        ],
      },
    },
  ]),
  answerAsClaude([{ type: 'text', text: 'I would end the sentence earlier.' }]),
];

describe('app with its services', () => {
  it('should cut by words, and let Eddy suggest more', async () => {
    let steps = 0;
    const requests = await fakeServices((request) => {
      const { path, headers } = request;

      if (path.includes('/models')) {
        return headers.authorization === 'Bearer wrong'
          ? { status: 401, json: { error: { message: 'no' } } }
          : { json: { data: [], has_more: false } };
      }

      return path.includes('/responses')
        ? listen(request)
        : { events: STEPS[steps++] };
    });
    const { app, page, root } = await openApp(
      ['--password-store=basic'],
      goWithoutModel,
    );

    onTestFinished(async () => app.close());

    await page.getByLabel('What are you making?').fill('Launch');
    await page.getByRole('button', { name: 'New film' }).click();

    // the keys of the person
    const eddy = page.getByRole('complementary', { name: 'Eddy' });
    const openai = eddy.getByRole('form', { name: 'Connect OpenAI' });

    await openai.getByLabel('Key').fill('wrong');
    await openai.getByRole('button', { name: 'Connect' }).click();
    await openai.getByText(/OpenAI does not accept the key/).waitFor();
    await openai.getByLabel('Key').fill('right');
    await openai.getByRole('button', { name: 'Connect' }).click();
    await openai.waitFor({ state: 'detached' });

    const claude = eddy.getByRole('form', { name: 'Connect Claude' });

    await claude.getByLabel('Key').fill('right');
    await claude.getByLabel('Key').press('Enter');
    await claude.waitFor({ state: 'detached' });

    // Astra listens as soon as there is something to hear
    const recording = await makeRecording(root);

    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [path],
      });
    }, recording);
    await page.getByRole('button', { name: 'Import files' }).click();
    await page
      .getByRole('listitem')
      .getByRole('button', { name: 'Face', exact: true })
      .click();
    await page.getByRole('button', { name: 'Script', exact: true }).click();
    await page.getByText('17 of 17').waitFor();

    // cuts two words
    await page.locator('[data-word="1"]').click();
    await page.locator('[data-word="2"]').click({ modifiers: ['Shift'] });
    await page.getByRole('button', { name: 'Cut', exact: true }).click();
    await page.getByText('15 of 17').waitFor();

    // Eddy suggests more
    await eddy.getByLabel('Ask Eddy').fill('Make the beginning shorter');
    await eddy.getByRole('button', { name: 'Send' }).click();
    await eddy.getByText('I would end the sentence earlier.').waitFor();
    await eddy.getByRole('button', { name: 'Accept' }).click();
    await page.getByText('12 of 17').waitFor();

    // the key that lets go of a selection closes what lies above the film
    const tools = page.getByRole('dialog', { name: 'What Eddy may do' });

    await eddy.getByRole('button', { name: 'Tools' }).click();
    await tools
      .getByRole('group', { name: 'Cut words out' })
      .getByRole('button', { name: 'Off' })
      .click();
    await page.keyboard.press('Escape');
    await tools.waitFor({ state: 'detached' });

    // everything is there again after the film was closed
    await page.getByRole('button', { name: 'All films' }).click();
    await page.getByRole('button', { name: /Launch/ }).click();
    await page.getByText('12 of 17').waitFor();
    await eddy.getByText('Accepted').waitFor();
    await eddy.getByRole('button', { name: 'Tools' }).click();
    expect(
      await tools
        .getByRole('group', { name: 'Cut words out' })
        .getByRole('button', { name: 'Off' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      requests.filter(({ path }) => path.includes('/responses')),
    ).toHaveLength(1);
  });
});
