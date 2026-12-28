import { expect, fn } from 'storybook/test';

import { LineStatus } from './LineStatus';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/LineStatus',
  component: LineStatus,
  tags: ['autodocs'],
  args: { seconds: 4.2, takes: 0, onShow: fn(), onRecord: fn() },
} satisfies Meta<typeof LineStatus>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Not recorded')).toBeVisible();
    await expect(canvas.getByText('about 4 s')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(args.onRecord).toHaveBeenCalledOnce();
  },
};

export const OneTake: Story = {
  args: { takes: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('1 take, none used')).toBeVisible();
  },
};

export const SeveralTakes: Story = {
  args: { takes: 3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('3 takes, none used')).toBeVisible();
  },
};

export const InTheFilm: Story = {
  args: { takes: 1, time: '0:05' },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show it in the film at 0:05' }),
    );
    await expect(args.onShow).toHaveBeenCalledOnce();
  },
};
