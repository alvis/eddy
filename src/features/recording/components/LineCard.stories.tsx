import { expect, fn } from 'storybook/test';

import { LineCard } from './LineCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/LineCard',
  component: LineCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <ol className="w-[232px]">
        <Story />
      </ol>
    ),
  ],
  args: {
    line: {
      id: 'line-1',
      text: 'Every week, I used to lose a whole morning to booking meetings.',
    },
    number: 1,
    takes: 1,
    isInFilm: true,
    isCurrent: false,
    isDisabled: false,
    onChoose: fn(),
    onChange: fn(),
  },
} satisfies Meta<typeof LineCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Recorded: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /^Line 1\s*1 take/ }),
    );
    await expect(args.onChoose).toHaveBeenCalledOnce();
  },
};

export const Current: Story = {
  args: { isCurrent: true, isDisabled: true, takes: 2, isInFilm: false },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('2 takes, none used')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Change the words' }),
    );
    await expect(args.onChange).toHaveBeenCalledOnce();
  },
};

export const Missing: Story = {
  args: { takes: 0, isInFilm: false, isDisabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Missing')).toBeVisible();
    await expect(canvas.getByRole('button')).toBeDisabled();
  },
};
