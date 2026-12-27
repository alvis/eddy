import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { Accounts } from '../../src/desktop/accounts';
import { SpendingBook } from '../../src/desktop/spending';
import { fakeServices } from '../services/fake-service';

// turns a text around, which is enough to tell that it was encrypted
const turn = (text: string): string => [...text].toReversed().join('');

const directory = await mkdtemp(join(tmpdir(), 'eddy-accounts-'));

// gives every test a file of its own
const makePath = (): string => join(directory, `${randomUUID()}.json`);

describe('cl:Accounts', () => {
  const open = (
    environment: Record<string, string | undefined> = {},
    path = makePath(),
  ): Accounts =>
    new Accounts({
      path,
      environment,
      vault: {
        encrypt: async (text) => Buffer.from(turn(text)),
        decrypt: async (secret) => turn(secret.toString()),
      },
    });

  it('should keep a key encrypted once its service accepts it', async () => {
    const requests = await fakeServices(() => ({ json: { data: [] } }));
    const path = makePath();
    const accounts = open({}, path);

    await accounts.connect('openai', ' sk-secret\n');

    expect(requests[0]!.headers.authorization).toBe('Bearer sk-secret');
    expect(await open({}, path).getKey('openai')).toBe('sk-secret');
    expect(await accounts.list()).toEqual([
      { service: 'openai', isConnected: true },
      { service: 'claude', isConnected: false },
    ]);
    expect(await readFile(path, 'utf8')).not.toContain('sk-secret');
    expect((await stat(path)).mode & 0o777).toBe(0o600);
  });

  it('should not keep a wrong key', async () => {
    await fakeServices(() => ({ status: 401, json: {} }));

    const accounts = open();

    await expect(accounts.connect('claude', 'wrong')).rejects.toThrow(
      'does not accept the key',
    );
    await expect(accounts.getKey('claude')).rejects.toThrow(
      'Connect Claude first.',
    );
  });

  it('should fall back to a key of the environment', async () => {
    await fakeServices(() => ({ json: { data: [] } }));

    const accounts = open({ ANTHROPIC_API_KEY: 'from outside' });

    await accounts.connect('claude', 'entered');

    expect(await accounts.getKey('claude')).toBe('entered');

    await accounts.disconnect('claude');

    expect(await accounts.getKey('claude')).toBe('from outside');
    expect(await accounts.list()).toContainEqual({
      service: 'claude',
      isConnected: true,
    });
  });
});

describe('cl:SpendingBook', () => {
  it('should add up the costs of a month and stop at the limit', async () => {
    const onChange = vi.fn<(spending: unknown) => void>();
    const path = makePath();
    const book = new SpendingBook({ path, limit: 2, onChange });

    await book.check();
    await Promise.all([
      book.add({ service: 'claude', dollars: 0.5 }),
      book.add({ service: 'openai', dollars: 1 }),
      book.add({ service: 'openai', dollars: 1 }),
    ]);

    expect(await book.read()).toEqual({ dollars: 2.5, limit: 2 });
    expect(onChange).toHaveBeenLastCalledWith({ dollars: 2.5, limit: 2 });
    await expect(book.check()).rejects.toThrow(
      'Eddy has spent $2.50 this month, and the limit is $2.',
    );
  });

  it('should begin again with a new month', async () => {
    const path = makePath();

    await writeFile(path, JSON.stringify({ '2020-01': { claude: 9 } }));

    const book = new SpendingBook({ path, limit: 2, onChange: () => {} });

    expect(await book.read()).toEqual({ dollars: 0, limit: 2 });
  });

  it('should not go on with a file it does not understand', async () => {
    const path = makePath();

    await writeFile(path, 'nothing');

    const book = new SpendingBook({ path, limit: 2, onChange: () => {} });
    const cost = { service: 'claude', dollars: 1 } as const;

    await expect(book.add(cost)).rejects.toThrow('JSON');
    await expect(book.add(cost)).rejects.toThrow('JSON');
  });
});
