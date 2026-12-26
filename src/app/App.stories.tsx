import { expect, fn } from 'storybook/test';

import { createFilm } from '#film';

import { App } from './App';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'App/App',
  component: App,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-[860px] w-[1512px]">
        <Story />
      </div>
    ),
  ],
  args: {
    bridge: {
      listFilms: fn(async () => [
        { id: 'Demo', name: 'Demo', seconds: 12, changedAt: 0 },
      ]),
      createFilm: fn(async (name: string) => ({
        id: name,
        film: createFilm(name),
      })),
      openFilm: fn(async (id: string) => ({ id, film: createFilm(id) })),
      saveFilm: fn(),
      chooseFootage: fn(async () => []),
      readFootage: fn(),
      preparePreview: fn(),
      exportFilm: fn(async () => ''),
      cancelExport: fn(),
      showFile: fn(),
      getDroppedPath: fn(() => ''),
      subscribe: () => fn(),
    },
  },
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: /Demo/ }));
    await expect(await canvas.findByLabelText('Name of the film')).toHaveValue(
      'Demo',
    );

    await userEvent.click(canvas.getByRole('button', { name: 'All films' }));
    await userEvent.type(
      canvas.getByLabelText('What are you making?'),
      'Weekly update{Enter}',
    );
    await expect(await canvas.findByLabelText('Name of the film')).toHaveValue(
      'Weekly update',
    );
  },
};
