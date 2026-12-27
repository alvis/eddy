import { expect } from 'storybook/test';

import { Face } from './Face';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/Face',
  component: Face,
  tags: ['autodocs'],
} satisfies Meta<typeof Face>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg')).toBeVisible();
  },
};
