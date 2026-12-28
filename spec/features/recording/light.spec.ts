import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STRIP_COLUMNS } from '#bridge';

import { measureLight } from '../../../src/features/recording/review/light';

import { film } from './fixtures';

const [source] = film.sources;

const rate = { num: 30, den: 1 };

const drawImage = vi.fn<(...values: unknown[]) => void>();

const decode = vi.fn<() => Promise<void>>();

describe('fn:measureLight', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'Image',
      class {
        public naturalWidth = STRIP_COLUMNS * 160;
        public decode = decode;
      },
    );
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        public getContext = (): unknown => ({
          drawImage,
          getImageData: () => ({ data: [255, 0, 0, 255] }),
        });
      },
    );
    decode.mockResolvedValue();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('should weigh the colors of the picture at that moment', async () => {
    const second = STRIP_COLUMNS + 2;

    expect(await measureLight(source!, second * 30 + 29, rate)).toBeCloseTo(
      0.21,
    );
    expect(drawImage).toHaveBeenCalledWith(
      expect.anything(),
      320,
      90,
      160,
      90,
      0,
      0,
      1,
      1,
    );
  });

  it('should know nothing about a sound', async () => {
    const song = film.sources.find(({ kind }) => kind === 'audio')!;

    expect(await measureLight(song, 0, rate)).toBeUndefined();
    expect(
      await measureLight({ ...source!, size: undefined }, 0, rate),
    ).toBeUndefined();
  });

  it('should go without pictures that cannot be read', async () => {
    decode.mockRejectedValue(new Error('gone'));

    expect(await measureLight(source!, 0, rate)).toBeUndefined();
  });
});
