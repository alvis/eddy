import { expect, fireEvent } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { TrackBench } from './TrackBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/TrackBench',
  component: TrackBench,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { id: 'music-1' },
} satisfies Meta<typeof TrackBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Sound: Story = {
  play: async ({ canvas, userEvent }) => {
    const level = canvas.getByRole('slider', { name: /Level/ });
    const name = canvas.getByLabelText('Name');

    await fireEvent.change(level, { target: { value: '-9' } });
    await fireEvent.pointerUp(level);
    await expect(level).toHaveAttribute('aria-valuetext', '-9 dB');

    await userEvent.clear(name);
    await userEvent.type(name, 'Song');
    await userEvent.tab();
    await userEvent.click(name);
    await userEvent.tab();
    await expect(name).toHaveValue('Song');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove this layer' }),
    );
  },
};

export const Face: Story = {
  args: { id: 'face' },
  play: async ({ canvas }) => {
    // every film keeps this layer
    await expect(canvas.queryByRole('button')).toBeNull();
    await expect(canvas.queryByRole('slider')).toBeNull();
  },
};
