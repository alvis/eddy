import { expect, fn } from 'storybook/test';

import { picture, song, talk } from '../.stories.fixtures';

import { SOURCE_DRAG_TYPE, SourceCard } from './SourceCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/SourceCard',
  component: SourceCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <ul className="w-80">
        <Story />
      </ul>
    ),
  ],
  args: {
    source: talk,
    rate: { num: 30, den: 1 },
    share: 1,
    isUsed: true,
    places: [
      { track: 'face', label: 'Face' },
      { track: 'screen-1', label: 'Screen' },
    ],
    onAdd: fn(),
  },
} satisfies Meta<typeof SourceCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('1:00, in the film')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Screen' }));
    await expect(args.onAdd).toHaveBeenCalledWith('screen-1');

    const dataTransfer = new DataTransfer();

    canvas
      .getByRole('listitem')
      .dispatchEvent(
        new DragEvent('dragstart', { bubbles: true, dataTransfer }),
      );
    await expect(dataTransfer.getData(SOURCE_DRAG_TYPE)).toBe(talk.id);
  },
};

export const GettingReady: Story = {
  args: { share: 0.42, isUsed: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Getting ready, 42%')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Face' })).toBeDisabled();
  },
};

export const Sound: Story = { args: { source: song } };

export const Picture: Story = {
  args: { source: picture, isUsed: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Picture')).toBeVisible();
  },
};
