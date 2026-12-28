import { expect } from 'storybook/test';

import { getScript } from '#session';

import { film, talk, transcript } from '#stories';

import { WordRow } from './WordRow';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { words } = getScript(film, { [talk.key]: transcript });

const meta = {
  title: 'Features/Editing/WordRow',
  component: WordRow,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  args: { words, offset: 0 },
} satisfies Meta<typeof WordRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Tuesday?')).toBeVisible();
    await expect(canvas.getByText('team')).not.toBeVisible();
    // a long cut is folded away
    await userEvent.click(canvas.getByText(/^\d+ words cut$/));
    await expect(canvas.getByText('team')).toBeVisible();
  },
};

export const RightToLeft: Story = {
  args: {
    words: ['كل ', 'أسبوع ', 'أضعت ', 'صباحا.'].map((shown, index) => ({
      ...words[index]!,
      shown,
      isFiller: false,
    })),
  },
};
