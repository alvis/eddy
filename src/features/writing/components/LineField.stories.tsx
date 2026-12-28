import { expect, fireEvent, fn } from 'storybook/test';

import { LineField } from './LineField';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/LineField',
  component: LineField,
  tags: ['autodocs'],
  args: {
    'aria-label': 'Line 1',
    'text': 'Every week I lost a morning.',
    'isCurrent': false,
    'onChoose': fn(),
    'onWrite': fn(),
    'onSplit': fn(),
    'onEmpty': fn(),
  },
} satisfies Meta<typeof LineField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText('Line 1');

    await userEvent.click(field);
    await expect(args.onChoose).toHaveBeenCalledOnce();
    await userEvent.tab();
    await expect(args.onWrite).not.toHaveBeenCalled();
    await userEvent.type(field, ' Really.');
    await userEvent.tab();
    await expect(args.onWrite).toHaveBeenCalledWith(
      'Every week I lost a morning. Really.',
    );
  },
};

export const Splitting: Story = {
  args: { isCurrent: true },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText<HTMLTextAreaElement>('Line 1');

    // the person can write at once
    await expect(field).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onSplit).toHaveBeenLastCalledWith([
      'Every week I lost a morning.',
      '',
    ]);

    field.setSelectionRange('Every week'.length, 'Every week I'.length);
    await userEvent.keyboard('{Enter}');
    await expect(args.onSplit).toHaveBeenLastCalledWith([
      'Every week',
      'lost a morning.',
    ]);
  },
};

export const Pasting: Story = {
  args: { isCurrent: true },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText<HTMLTextAreaElement>('Line 1');

    await userEvent.paste(' It was slow.');
    await expect(args.onSplit).not.toHaveBeenCalled();

    field.setSelectionRange(0, 'Every week'.length);
    await userEvent.paste('It was slow.\n\nEach Monday');
    await expect(args.onSplit).toHaveBeenLastCalledWith([
      'It was slow.',
      'Each Monday I lost a morning. It was slow.',
    ]);
  },
};

export const Empty: Story = {
  args: { text: '', isCurrent: true },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText('Line 1');

    await userEvent.keyboard('{Enter}');
    await expect(args.onSplit).not.toHaveBeenCalled();

    // looking at another app is not leaving the line
    await fireEvent.blur(field);
    await expect(args.onEmpty).not.toHaveBeenCalled();

    await userEvent.keyboard('{Backspace}');
    await expect(args.onEmpty).toHaveBeenCalledOnce();
    await userEvent.tab();
    await expect(args.onEmpty).toHaveBeenCalledTimes(2);
  },
};

export const WithRecordings: Story = {
  args: { isCurrent: true, onEmpty: undefined },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText('Line 1');

    await userEvent.clear(field);
    await userEvent.keyboard('{Backspace}');
    await userEvent.tab();
    await expect(field).toHaveValue('Every week I lost a morning.');
  },
};
