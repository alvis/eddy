import { describe, expect, it, vi } from 'vitest';

import { callService, checkKey } from '#services';

import { getCost } from '../../src/services/prices';

import { fakeServices } from './fake-service';

describe('fn:checkKey', () => {
  it.each(['claude', 'openai'] as const)(
    'should ask %s for its models, which costs nothing',
    async (service) => {
      const requests = await fakeServices(() => ({ json: { data: [] } }));

      await checkKey(service, 'secret');

      expect(requests).toMatchObject([{ path: /^\/v1\/models/ }]);
      expect(JSON.stringify(requests[0]!.headers)).toContain('secret');
    },
  );

  it('should accept a key that may only be used for answers', async () => {
    await fakeServices(() => ({ status: 403, json: {} }));

    await expect(checkKey('openai', 'limited')).resolves.toBeUndefined();
  });
});

describe('fn:callService', () => {
  it.each([
    [401, 'OpenAI does not accept the key'],
    [429, 'OpenAI takes no more requests now'],
    [503, 'OpenAI has a problem at the moment'],
    [400, 'OpenAI refused the request: 400 too long'],
  ])('should explain the status %i', async (status, reason) => {
    await fakeServices(() => ({
      status,
      json: { error: { message: 'too long' } },
    }));

    await expect(checkKey('openai', 'secret')).rejects.toThrow(reason);
  });

  it('should tell when there is no connection', async () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'http://127.0.0.1:1');

    await expect(checkKey('claude', 'secret')).rejects.toThrow(
      'Claude cannot be reached',
    );

    vi.unstubAllEnvs();
  });

  it('should pass on what is not about the service', async () => {
    const error = new Error('no room on the disk');

    await expect(
      callService('claude', async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(await callService('claude', async () => 'fine')).toBe('fine');
  });
});

describe('fn:getCost', () => {
  const usage = { input: 1000, cached: 10_000, stored: 0, output: 100 };

  it('should add up what each kind of token costs', () => {
    expect(getCost('gpt-6.3-astra', usage)).toBeCloseTo(0.016);
    expect(getCost('claude-opus-5-6', usage)).toBeCloseTo(0.008);
  });

  it('should count an unknown model as a dear one', () => {
    expect(getCost('claude-next', usage)).toBeCloseTo(0.02);
  });
});
