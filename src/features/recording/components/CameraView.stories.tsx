import { expect, waitFor } from 'storybook/test';

import { createStream } from '../.stories.fixtures';

import { CameraView } from './CameraView';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/CameraView',
  component: CameraView,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-[360px] w-[640px] bg-ground">
        <Story />
      </div>
    ),
  ],
  args: { stream: createStream() },
} satisfies Meta<typeof CameraView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const video = canvas.getByLabelText<HTMLVideoElement>('Camera picture');

    await waitFor(async () => expect(video.videoWidth).toBeGreaterThan(0));
  },
};

export const NoPicture: Story = {
  args: { stream: new MediaStream() },
  play: async ({ canvas }) => {
    // a phone that is not locked answers without a picture
    await expect(
      await canvas.findByRole('status', {}, { timeout: 5000 }),
    ).toHaveTextContent(/^The camera sends no picture/);
  },
};
