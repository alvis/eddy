import { expect, fn } from 'storybook/test';

import { MissingLineCard } from './MissingLineCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/MissingLineCard',
  component: MissingLineCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  args: {
    line: { id: 'line-3', text: 'Then we built Slot, in one weekend.' },
    number: 3,
    onRecord: fn(),
  },
} satisfies Meta<typeof MissingLineCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Line 3')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Record this line' }),
    );
    await expect(args.onRecord).toHaveBeenCalledOnce();
  },
};
