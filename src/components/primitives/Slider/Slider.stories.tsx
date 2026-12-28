import { expect, fireEvent, fn } from 'storybook/test';

import { Slider } from './Slider';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Primitives/Slider',
  component: Slider,
  tags: ['autodocs'],
  args: {
    label: 'Level',
    value: -6,
    min: -40,
    max: 12,
    text: '-6 dB',
    onSlide: fn(),
    onRelease: fn(),
  },
} satisfies Meta<typeof Slider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const slider = canvas.getByRole('slider', { name: /Level/ });

    await expect(slider).toHaveAttribute('aria-valuetext', '-6 dB');
    await fireEvent.change(slider, { target: { value: '2' } });
    await expect(args.onSlide).toHaveBeenCalledWith(2);
    await fireEvent.pointerUp(slider);
    await expect(args.onRelease).toHaveBeenCalledOnce();
  },
};

export const WithoutText: Story = { args: { text: undefined } };
