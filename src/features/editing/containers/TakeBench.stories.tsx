import { expect } from 'storybook/test';

import { useSession } from '#session';
import { talk, withFilm } from '#stories';

import { TakeBench } from './TakeBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/TakeBench',
  component: TakeBench,
  tags: ['autodocs'],
  decorators: [
    // the bench always gets the clip that is selected
    (Story, { args }) => {
      const id = useSession(({ selection }) => selection?.id);
      const line = useSession((state) => state.line);

      return (
        <>
          <Story args={{ ...args, id: id ?? args.id }} />
          <output>{line}</output>
        </>
      );
    },
    withFilm(({ getState }) => {
      getState().edit([
        {
          type: 'addLines',
          lines: [{ text: 'Every week I lost a whole morning.' }],
        },
        ...[
          { line: 'line-1', source: talk.id, in: 0, out: 150 },
          { line: 'line-1', source: talk.id, in: 900, out: 1000 },
        ].map((take) => ({ type: 'addTake', take }) as const),
      ]);
    }),
  ],
  args: { id: 'clip-1' },
} satisfies Meta<typeof TakeBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('button', { name: /Take 1/ });
    const second = canvas.getByRole('button', { name: /Take 2/ });

    // the take that is shown stays as it was trimmed
    await userEvent.click(first);
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(second);
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(canvas.getByRole('button', { name: 'Record again' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('line-1');
  },
};

export const WithoutALine: Story = {
  args: { id: 'clip-3' },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};
