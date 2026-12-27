import { makePreview } from '#media';

import type { Footage, StudioApi } from '#bridge';
import type { FrameRate } from '#film';

import type { StudioParams } from './studio';

/** makes preview files, once for everybody who waits for them */
export class PreviewDesk {
  readonly #params: Pick<StudioParams, 'announce' | 'config' | 'previews'>;
  readonly #running = new Map<string, Promise<void>>();

  /**
   * prepares a desk without any work
   * @param params what it needs from the computer
   */
  constructor(params: Pick<StudioParams, 'announce' | 'config' | 'previews'>) {
    this.#params = params;
  }

  /**
   * makes the preview files of a source, unless they are there
   * @param footage source to prepare
   * @param rate frames per second of the film
   */
  public async prepare(
    footage: Footage,
    rate: FrameRate,
  ): ReturnType<StudioApi['preparePreview']> {
    const { key } = footage;
    const running = this.#running.get(key) ?? this.#make(footage, rate);

    // importing and listening ask for the same files at the same time
    this.#running.set(key, running);

    try {
      await running;
    } finally {
      this.#running.delete(key);
    }
  }

  /**
   * makes the preview files and tells the window how far they are
   * @param footage source to prepare
   * @param rate frames per second of the film
   */
  async #make(footage: Footage, rate: FrameRate): Promise<void> {
    const { announce, config, previews } = this.#params;

    await makePreview(footage, {
      rate,
      ffmpeg: config.tools.ffmpeg,
      directory: previews,
      onProgress: (share) => {
        announce('previewProgress', { key: footage.key, share });
      },
    });
  }
}
