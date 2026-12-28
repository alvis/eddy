import { expect, waitFor } from 'storybook/test';

import { splitWords } from '#film';

import { Prompter } from './Prompter';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/Prompter',
  component: Prompter,
  tags: ['autodocs'],
  args: {
    paragraphs: [
      {
        id: 'first',
        words: splitWords(
          'Every week, I used to lose a whole morning to booking meetings.',
        ),
      },
      { id: 'second', words: splitWords('Now it takes one message.') },
    ],
    position: 3,
    rows: 3,
    textSize: 46,
  },
  decorators: [
    (Story) => (
      <div className="bg-ground p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Prompter>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FirstRow: Story = {
  play: async ({ canvas }) => {
    const text = canvas.getByRole('group', { name: 'Text to read' });

    await expect(text).toHaveTextContent(
      'Every week, I used to lose a whole morning to booking meetings.Now it takes one message.',
    );
    await expect(canvas.getByText('used')).toBeVisible();
    await expect(text.scrollTop).toBe(0);
  },
};

export const FurtherDown: Story = {
  args: { position: 14 },
  play: async ({ canvas }) => {
    const text = canvas.getByRole('group', { name: 'Text to read' });

    // the row that is read moves up to the lens
    await waitFor(async () => expect(text.scrollTop).toBeGreaterThan(0));
  },
};

export const Finished: Story = {
  args: { position: Infinity },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Text to read' }).scrollTop,
    ).toBe(0);
  },
};

export const RightToLeft: Story = {
  args: {
    paragraphs: [
      {
        id: 'first',
        words: splitWords('كل أسبوع كنت أضيع صباحا كاملا.', 'ar'),
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      getComputedStyle(canvas.getByText('أضيع').closest('p')!).direction,
    ).toBe('rtl');
  },
};

export const WithoutSpaces: Story = {
  args: {
    paragraphs: [
      {
        id: 'first',
        words: splitWords('每週我都浪費整個早上安排會議。', 'zh'),
      },
    ],
  },
};
