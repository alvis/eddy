import { expect } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { ClipBench } from './ClipBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** frame in the first clip */
const INSIDE_FIRST_CLIP = 60;

const meta = {
  title: 'Features/Editing/ClipBench',
  component: ClipBench,
  tags: ['autodocs'],
  decorators: [
    withFilm(({ getState }) => {
      getState().seek(INSIDE_FIRST_CLIP);
    }),
  ],
  args: { id: 'clip-1' },
} satisfies Meta<typeof ClipBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const summary = canvas.getByText(/Monday take/);

    await expect(summary).toHaveTextContent('0:00.00 to 0:05.00');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Start 1 frame later' }),
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'End 1 frame earlier' }),
    );
    await expect(summary).toHaveTextContent('0:00.01 to 0:04.29');
    await expect(
      canvas.getByRole('button', { name: 'Split here' }),
    ).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Add a zoom' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Split here' }));
    // the clip ends where the playhead was
    await expect(summary).toHaveTextContent('0:00.01 to 0:02.01');
    // nothing is selected in this story, so nothing is removed
    await userEvent.click(canvas.getByRole('button', { name: 'Remove' }));
    await expect(summary).toBeVisible();
  },
};

export const AwayFromPlayhead: Story = {
  args: { id: 'clip-2' },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('button', { name: 'Split here' }),
    ).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Add a zoom' }));
  },
};
