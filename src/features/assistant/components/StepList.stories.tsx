import { expect } from 'storybook/test';

import { StepList } from './StepList';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/StepList',
  component: StepList,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[340px] bg-panel p-3">
        <Story />
      </div>
    ),
  ],
  args: {
    steps: [
      { label: 'Read the film', state: 'done' },
      { label: 'I look for a stronger beginning.', state: 'note' },
      { label: 'Watched Monday take.mp4', state: 'failed' },
      { label: 'Searched for “price”', state: 'running' },
    ],
  },
} satisfies Meta<typeof StepList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const [read, note, watched, searched] = canvas.getAllByRole('listitem');

    await expect(read).toHaveTextContent(/^Read the film$/);
    await expect(note).toHaveTextContent('I look for a stronger beginning.');
    await expect(watched).toHaveTextContent('did not work');
    await expect(searched).toHaveTextContent('not finished yet');
  },
};
