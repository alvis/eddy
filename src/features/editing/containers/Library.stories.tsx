import { expect, within } from 'storybook/test';

import { createFilm, startHistory } from '#film';

import { talk, withFilm } from '#stories';

import { Library } from './Library';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Library',
  component: Library,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[560px] w-80 bg-panel">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Library>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, userEvent }) => {
    const [first] = canvas.getAllByRole('listitem');
    const picture = canvas.getByText('Team view.jpg').closest('li')!;

    await expect(first).toHaveTextContent('1:00, in the film');
    await expect(picture).not.toHaveTextContent('in the film');

    for (const name of ['Face', 'Screen']) {
      await userEvent.click(within(picture).getByRole('button', { name }));
    }

    await expect(picture).toHaveTextContent('in the film');
    await userEvent.click(canvas.getByRole('button', { name: 'Import files' }));
  },
};

export const Searching: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('searchbox');

    await userEvent.type(field, 'calendar');
    await expect(canvas.getAllByText(/^Said in/)).toHaveLength(2);
    await userEvent.clear(field);
    await expect(canvas.getByText('Team view.jpg')).toBeVisible();
  },
};

export const Reading: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({
        previews: { [talk.key]: 0.3 },
        importing: ['/footage/Friday take.mov'],
      });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Getting ready, 30%')).toBeVisible();
    await expect(canvas.getByText('Reading Friday take.mov')).toBeVisible();
  },
};

export const Empty: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('Empty')) });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Drop recordings/)).toBeVisible();
  },
};
