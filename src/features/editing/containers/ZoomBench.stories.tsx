import { expect, fireEvent } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { ZoomBench } from './ZoomBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/ZoomBench',
  component: ZoomBench,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { id: 'zoom-1' },
} satisfies Meta<typeof ZoomBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const size = canvas.getByRole('slider', { name: /Size/ });

    await expect(size).toHaveValue('125');
    await fireEvent.change(size, { target: { value: '180' } });
    await fireEvent.pointerUp(size);
    await expect(size).toHaveAttribute('aria-valuetext', '180%');
  },
};
