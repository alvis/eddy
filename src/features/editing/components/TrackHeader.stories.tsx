import { expect, fn } from 'storybook/test';

import { TrackHeader } from './TrackHeader';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/TrackHeader',
  component: TrackHeader,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="h-8 w-40">
        <Story />
      </div>
    ),
  ],
  args: {
    track: { id: 'music-1', kind: 'music', name: 'Music' },
    isSelected: false,
    onSelect: fn(),
    onSwitch: fn(),
  },
} satisfies Meta<typeof TrackHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Sound: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Mute Music' }));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Play only Music' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Lock Music' }));
    await expect(args.onSwitch).toHaveBeenNthCalledWith(1, 'isMuted');
    await expect(args.onSwitch).toHaveBeenNthCalledWith(2, 'isSolo');
    await expect(args.onSwitch).toHaveBeenLastCalledWith('isLocked');

    await userEvent.click(canvas.getByRole('button', { name: 'Music' }));
    await expect(args.onSelect).toHaveBeenCalledOnce();
  },
};

export const HiddenAndLocked: Story = {
  args: {
    track: {
      id: 'screen-1',
      kind: 'screen',
      name: 'Screen',
      isHidden: true,
      isLocked: true,
    },
    isSelected: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Hide Screen' }),
    ).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Visible: Story = {
  args: { track: { id: 'face', kind: 'face', name: 'Face' } },
};
