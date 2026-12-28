import { expect, fn } from 'storybook/test';

import { TakeReview } from './TakeReview';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/TakeReview',
  component: TakeReview,
  tags: ['autodocs'],
  args: {
    remarks: ['4.2 s, planned 4.0 s.', 'Darker than the clip beside it.'],
    isGoingOn: false,
    onKeep: fn(),
    onRepeat: fn(),
    onReplay: fn(),
  },
} satisfies Meta<typeof TakeReview>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OneLine: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      '4.2 s, planned 4.0 s. Darker than the clip beside it.',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Keep it' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Once more' }));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Hear it in the film' }),
    );
    await expect(args.onKeep).toHaveBeenCalledOnce();
    await expect(args.onRepeat).toHaveBeenCalledOnce();
    await expect(args.onReplay).toHaveBeenCalledOnce();
  },
};

export const AllMissing: Story = {
  args: { isGoingOn: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Keep it, next line' }),
    ).toBeEnabled();
  },
};
