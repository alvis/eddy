import { expect, fireEvent, fn } from 'storybook/test';

import { Block } from './Block';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Block',
  component: Block,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-6">
        <Story />
      </div>
    ),
  ],
  args: {
    label: 'Slot screen.mp4 on Screen',
    left: 20,
    width: 160,
    color: 'var(--color-layer-screen)',
    isSelected: false,
    children: 'Slot screen.mp4',
    onSelect: fn(),
    onGrab: fn(),
    onGrabEdge: fn(),
  },
} satisfies Meta<typeof Block>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(args.onSelect).toHaveBeenCalledOnce();
    await expect(args.onGrab).toHaveBeenCalledOnce();

    await fireEvent.pointerDown(
      canvasElement.querySelector('[data-side="end"]')!,
    );
    await expect(args.onGrabEdge).toHaveBeenCalledWith(
      expect.anything(),
      'end',
    );
  },
};

export const Selected: Story = { args: { isSelected: true } };

export const Locked: Story = {
  args: { isLocked: true },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(args.onSelect).toHaveBeenCalledOnce();
    await expect(args.onGrab).not.toHaveBeenCalled();
    await expect(canvasElement.querySelector('[data-side]')).toBeNull();
  },
};
