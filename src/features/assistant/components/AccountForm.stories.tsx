import { expect, fn } from 'storybook/test';

import { AccountForm } from './AccountForm';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/AccountForm',
  component: AccountForm,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[340px] bg-panel p-3">
        <Story />
      </div>
    ),
  ],
  args: { service: 'claude', onConnect: fn() },
} satisfies Meta<typeof AccountForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('link', { name: 'Where to get a key' }),
    ).toHaveAttribute('href', 'https://platform.claude.com/keys/api-keys');
    await userEvent.click(canvas.getByRole('button', { name: 'Connect' }));
    await expect(args.onConnect).not.toHaveBeenCalled();
    await userEvent.type(canvas.getByLabelText('Key'), ' secret {Enter}');
    await expect(args.onConnect).toHaveBeenCalledWith('secret');
  },
};

export const Checking: Story = {
  args: { onConnect: fn(async () => Promise.race([])) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('Key'), 'secret{Enter}');
    await expect(
      canvas.getByRole('button', { name: 'Checking…' }),
    ).toBeDisabled();
  },
};

export const Refused: Story = {
  args: {
    service: 'openai',
    onConnect: fn(async () => {
      throw new Error('OpenAI does not know this key.');
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('Key'), 'secret{Enter}');
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'OpenAI does not know this key.',
    );
    await expect(canvas.getByRole('button', { name: 'Connect' })).toBeEnabled();
  },
};
