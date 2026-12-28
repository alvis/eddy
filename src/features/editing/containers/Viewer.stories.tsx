import { expect, fireEvent, fn, waitFor } from 'storybook/test';

import { getPreviewUrl, PREVIEW_FILES } from '#bridge';
import { createFilm, startHistory } from '#film';

import { screen, song, talk, withFilm } from '../.stories.fixtures';

import { Viewer } from './Viewer';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** moments of the example film, in frames */
const MOMENTS = {
  insideZoom: 60,
  beforeJoin: 142,
  onScreen: 200,
  beforeEnd: 440,
};

const meta = {
  title: 'Features/Editing/Viewer',
  component: Viewer,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[420px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Viewer>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playing: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().seek(MOMENTS.beforeJoin);
    }),
  ],
  play: async ({ canvas, canvasElement, userEvent }) => {
    // a dissolve needs both clips, and the music plays along
    const videos = [...canvasElement.querySelectorAll('video')];

    await expect(videos.map(({ src }) => src)).toEqual(
      [talk, talk, screen, song].map(({ key }) =>
        getPreviewUrl(key, PREVIEW_FILES.video),
      ),
    );
    // there are no files here, so the videos only pretend to play
    const play = fn();
    const pause = fn();
    const stopped = new Set(videos);

    for (const video of videos) {
      Object.defineProperty(video, 'paused', { get: () => stopped.has(video) });
      video.play = async () => {
        play();
        stopped.delete(video);
      };
      video.pause = () => {
        pause();
        stopped.add(video);
      };
      // a frame that was found is on the screen at once
      video.requestVideoFrameCallback = (callback) => {
        callback(0, {} as VideoFrameCallbackMetadata);

        return 0;
      };
    }

    await userEvent.click(canvas.getByRole('button', { name: 'Play' }));
    await waitFor(async () =>
      expect(canvas.getByLabelText('Position')).toHaveTextContent('0:05.10'),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Pause' }));
    await expect(play).toHaveBeenCalled();
    await expect(pause).toHaveBeenCalled();

    // a copy of the frame covers the video only while it stands still
    const still = videos[1]!.nextElementSibling;

    await fireEvent(videos[1]!, new Event('seeked'));
    await expect(still).toBeVisible();
    stopped.delete(videos[1]!);
    await fireEvent(videos[1]!, new Event('play'));
    await expect(still).not.toBeVisible();
    stopped.add(videos[1]!);
    await userEvent.click(canvas.getByRole('button', { name: 'Next cut' }));
    await expect(canvas.getByLabelText('Position')).toHaveTextContent(
      '0:10.00',
    );
  },
};

export const Zoomed: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().edit([
        {
          type: 'setJoin',
          clip: 'clip-2',
          join: { kind: 'blur', frames: 16 },
        },
      ]);
      getState().seek(MOMENTS.insideZoom);
    }),
  ],
  play: async ({ canvas, canvasElement, userEvent }) => {
    const content = canvasElement.querySelector('video')!.parentElement!;

    await waitFor(async () =>
      expect(content.style.transform).toContain('scale(1.25)'),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Next cut' }));
    await waitFor(async () =>
      expect(content.parentElement!.style.filter).toContain('blur'),
    );
  },
};

export const ToTheEnd: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().seek(MOMENTS.beforeEnd);
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Play' }));
    await waitFor(async () =>
      expect(canvas.getByRole('button', { name: 'Play' })).toBeVisible(),
    );
    await expect(canvas.getByLabelText('Position')).toHaveTextContent(
      '0:15.00',
    );
  },
};

export const FaceInACircle: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().addToFilm('source-4', { track: 'screen-1', frame: 330 });
      getState().seek(MOMENTS.onScreen);
    }),
  ],
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(
      canvasElement.querySelector('[style*="border-radius: 50%"]'),
    ).toBeVisible();
    // pictures are opened early like videos
    await userEvent.click(canvas.getByRole('button', { name: 'Next cut' }));
    await expect(canvasElement.querySelector('img')).toBeInTheDocument();
  },
};

export const GettingReady: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ previews: {} });
    }),
  ],
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText(/Getting your footage ready/)).toBeVisible();
    await expect(canvasElement.querySelector('video')).toBeNull();
  },
};

export const Empty: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('Empty')) });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Add footage/)).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Play' })).toBeDisabled();
  },
};
