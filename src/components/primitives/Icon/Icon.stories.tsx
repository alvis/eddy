import { expect } from 'storybook/test';

import { Icon } from './Icon';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Primitives/Icon',
  component: Icon,
  tags: ['autodocs'],
  args: { name: 'play' },
} satisfies Meta<typeof Icon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg')).toHaveAttribute(
      'width',
      '16',
    );
  },
};

export const Large: Story = {
  args: { name: 'film', size: 48 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg')).toHaveAttribute(
      'width',
      '48',
    );
  },
};
