import { expect, fireEvent, fn } from 'storybook/test';

import { AskForm } from './AskForm';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/AskForm',
  component: AskForm,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[340px] bg-panel p-3">
        <Story />
      </div>
    ),
  ],
  args: { isDisabled: false, onAsk: fn(), onDropTopic: fn() },
} satisfies Meta<typeof AskForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText('Ask Eddy');

    await expect(canvas.getByRole('button', { name: 'Send' })).toBeDisabled();
    await userEvent.type(field, '{Enter}');
    await expect(args.onAsk).not.toHaveBeenCalled();

    await userEvent.type(field, 'Shorter,{Shift>}{Enter}{/Shift}please');
    // this Enter only chooses a word in Japanese or Chinese
    await fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    await expect(args.onAsk).not.toHaveBeenCalled();

    await userEvent.keyboard('{Enter}');
    await expect(args.onAsk).toHaveBeenCalledWith('Shorter,\nplease');
    await expect(field).toHaveValue('');

    await userEvent.type(field, 'Again');
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }));
    await expect(args.onAsk).toHaveBeenLastCalledWith('Again');
  },
};

export const AboutSomething: Story = {
  args: { about: '“Every week I lost um a morn…”' },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText(/^About:/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ask about the whole film' }),
    );
    await expect(args.onDropTopic).toHaveBeenCalledOnce();
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText('Ask Eddy');

    // the person can write already, it is sent later
    await userEvent.type(field, 'Shorter{Enter}');
    await expect(args.onAsk).not.toHaveBeenCalled();
    await expect(field).toHaveValue('Shorter');
  },
};
