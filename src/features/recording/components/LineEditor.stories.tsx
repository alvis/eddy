import { expect, fn } from 'storybook/test';

import { LineEditor } from './LineEditor';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/LineEditor',
  component: LineEditor,
  tags: ['autodocs'],
  args: {
    line: { id: 'line-1', text: 'Now I send one link.', points: ['one link'] },
    onSave: fn(),
    onCancel: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof LineEditor>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const words = canvas.getByRole('textbox', { name: 'Words' });
    const points = canvas.getByRole('textbox', { name: /^Points/ });

    await expect(words).toHaveFocus();
    await userEvent.clear(words);
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled();
    await userEvent.type(words, ' Now I send a link. ');
    await userEvent.type(points, '\nthey choose\n');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(args.onSave).toHaveBeenLastCalledWith({
      text: 'Now I send a link.',
      points: ['one link', 'they choose'],
    });
    await userEvent.clear(points);
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await expect(args.onSave).toHaveBeenLastCalledWith({
      text: 'Now I send a link.',
      points: undefined,
    });
    await userEvent.keyboard('{Escape}');
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onCancel).toHaveBeenCalledTimes(2);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove the line' }),
    );
    await expect(args.onRemove).toHaveBeenCalledOnce();
  },
};

export const WithoutPoints: Story = {
  args: { line: { id: 'line-1', text: 'It is free.' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: /^Points/ })).toHaveValue(
      '',
    );
  },
};
