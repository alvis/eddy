import { expect, fireEvent } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { JoinBench } from './JoinBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/JoinBench',
  component: JoinBench,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { id: 'clip-2' },
} satisfies Meta<typeof JoinBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Dissolve: Story = {
  play: async ({ canvas, userEvent }) => {
    const length = canvas.getByRole('slider', { name: /Length/ });

    await fireEvent.change(length, { target: { value: '30' } });
    await fireEvent.pointerUp(length);
    await expect(length).toHaveAttribute('aria-valuetext', '1.00 s');

    await userEvent.click(canvas.getByRole('button', { name: 'Wipe' }));
    await expect(
      canvas.getByRole('button', { pressed: true }),
    ).toHaveTextContent('Wipe');
    await userEvent.click(canvas.getByRole('button', { name: 'Straight cut' }));
    await expect(length).not.toBeInTheDocument();
  },
};

export const StraightCut: Story = {
  args: { id: 'clip-3' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Push' }));
    await expect(
      canvas.getByRole('slider', { name: /Length/ }),
    ).toHaveAttribute('aria-valuetext', '0.50 s');
  },
};
