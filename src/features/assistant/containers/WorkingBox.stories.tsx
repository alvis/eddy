import { expect } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { WorkingBox } from './WorkingBox';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [, answer] = conversation.entries;

const meta = {
  title: 'Features/Assistant/WorkingBox',
  component: WorkingBox,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({ thought: 'The first sentence' });
    }),
  ],
  args: { entry: { ...answer!, text: '', suggestions: [] } },
} satisfies Meta<typeof WorkingBox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Working');
    await expect(canvas.getByText('The first sentence')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await expect(
      opened.store.getState().bridge.cancelThink,
    ).toHaveBeenCalledOnce();
  },
};

export const Beginning: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ thought: '' });
    }),
  ],
  args: { entry: { ...answer!, text: '', steps: [], suggestions: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('list')).toBeNull();
    await expect(canvas.queryByRole('paragraph')).toBeNull();
  },
};
