import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { startTalk } from '#assistant';

import { Accounts } from '../../src/desktop/accounts';
import { createAssistant } from '../../src/desktop/assistant';
import { readConfig } from '../../src/desktop/config';
import { FilmLibrary } from '../../src/desktop/library';
import { SpendingBook } from '../../src/desktop/spending';
import {
  answerAsClaude,
  fakeServices,
  THOUGHT_DOLLARS,
} from '../services/fake-service';

const directory = await mkdtemp(join(tmpdir(), 'eddy-assistant-'));
const library = new FilmLibrary({ directory: join(directory, 'films') });
const announce = vi.fn();
const spending = new SpendingBook({
  path: join(directory, 'spending.json'),
  limit: 20,
  onChange: vi.fn(),
});

const assistant = createAssistant({
  directory,
  library,
  spending,
  announce,
  config: await readConfig(join(directory, 'missing.toml')),
  accounts: new Accounts({
    path: join(directory, 'accounts.json'),
    environment: { ANTHROPIC_API_KEY: 'from outside' },
    vault: {
      encrypt: async (text) => Buffer.from(text),
      decrypt: async (secret) => secret.toString(),
    },
  }),
});

const request = {
  system: 'You are Eddy.',
  tools: [],
  messages: [{ role: 'user' as const, content: 'Hello' }],
};

describe('fn:createAssistant', () => {
  it('should ask Claude and count the price', async () => {
    await fakeServices(() => ({
      events: answerAsClaude([{ type: 'text', text: 'Hello.' }]),
    }));

    expect(await assistant.think(request)).toMatchObject({
      content: [{ type: 'text', text: 'Hello.' }],
      reason: 'end_turn',
    });
    expect(announce).toHaveBeenCalledWith('thoughtText', { text: 'Hello.' });
    expect((await spending.read()).dollars).toBeCloseTo(THOUGHT_DOLLARS);
  });

  it('should stop an answer', async () => {
    const requests = await fakeServices(() => ({
      events: answerAsClaude([]).slice(0, 1),
      isEndless: true,
    }));
    const outcome = expect(assistant.think(request)).rejects.toThrow('abort');

    await vi.waitFor(() => {
      expect(requests).toHaveLength(1);
    });
    await assistant.cancelThink();
    await outcome;
  });

  it('should keep the conversation with the film', async () => {
    const { id } = await library.create('Launch');

    expect(await assistant.openTalk(id)).toBeUndefined();

    const talk = { ...startTalk(), news: ['The person cut something.'] };

    await assistant.saveTalk(id, talk);

    expect(await assistant.openTalk(id)).toEqual(talk);
  });

  it('should keep what Eddy may do', async () => {
    expect(await assistant.readPreferences()).toEqual({ tools: {} });

    await assistant.savePreferences({ tools: { cut_pauses: 'off' } });

    expect(await assistant.readPreferences()).toEqual({
      tools: { cut_pauses: 'off' },
    });
    expect(
      await readFile(join(directory, 'preferences.json'), 'utf8'),
    ).toContain('cut_pauses');
  });
});
