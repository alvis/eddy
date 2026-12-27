import { expect } from 'storybook/test';

import { opened, SCRIPT_EDITS, withFilm } from '#stories';

import { LineWords } from './LineWords';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/LineWords',
  component: LineWords,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.getState().edit(SCRIPT_EDITS);
      store.setState({ workspace: 'write' });
    }),
  ],
  args: { index: 2, line: { id: 'line-3', text: 'Then we built Slot.' } },
} satisfies Meta<typeof LineWords>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('Line 3'), '{End} Really.');
    await userEvent.tab();
    await expect(opened.store.getState().history.film.lines).toContainEqual({
      id: 'line-3',
      text: 'Then we built Slot. Really.',
    });
  },
};
