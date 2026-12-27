import { expect } from 'storybook/test';

import { opened, SCRIPT_EDITS, withFilm } from '#stories';

import { LineTools } from './LineTools';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/LineTools',
  component: LineTools,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.getState().edit(SCRIPT_EDITS);
      store.setState({ workspace: 'write' });
    }),
  ],
  args: { index: 2, line: { id: 'line-3', text: 'Then we built Slot.' } },
} satisfies Meta<typeof LineTools>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    // it is the last line already
    await expect(
      canvas.getByRole('button', { name: 'Move the line down' }),
    ).toBeDisabled();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Move the line up' }),
    );
    await expect(
      opened.store.getState().history.film.lines.map(({ id }) => id),
    ).toEqual(['line-1', 'line-3', 'line-2']);
  },
};
