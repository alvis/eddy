import { expect, fn } from 'storybook/test';

import { getScript } from '#session';

import { film, talk, transcript } from '#stories';

import { WordBar } from './WordBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { words } = getScript(film, { [talk.key]: transcript });
const lost = words.findIndex(({ shown }) => shown === 'lost ');

const meta = {
  title: 'Features/Editing/WordBar',
  component: WordBar,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  args: {
    words: words.slice(0, lost),
    onCutWords: fn(),
    onRestoreWords: fn(),
    onChangeWords: fn(),
  },
} satisfies Meta<typeof WordBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Cut' }));
    await expect(args.onCutWords).toHaveBeenCalledOnce();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Change the words' }),
    );
    await userEvent.type(canvas.getByLabelText('New words'), ' saw{Enter}');
    await expect(args.onChangeWords).toHaveBeenCalledWith('Every week I saw');
    await expect(canvas.queryByLabelText('New words')).toBeNull();
  },
};

export const CutWord: Story = {
  args: { words: words.filter(({ shown }) => shown === 'wait. ') },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('1 word')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Put back' }));
    await expect(args.onRestoreWords).toHaveBeenCalledOnce();
  },
};

export const SeveralClips: Story = {
  args: { words },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Change the words' }),
    ).toBeDisabled();
  },
};
