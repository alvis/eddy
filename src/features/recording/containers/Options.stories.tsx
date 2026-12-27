import { expect, fireEvent, waitFor } from 'storybook/test';

import { withFilm } from '#stories';

import { studioCalls, withDesk } from '../.stories.fixtures';

import { Options } from './Options';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/Options',
  component: Options,
  tags: ['autodocs'],
  decorators: [
    withDesk({}, (desk) => {
      void desk.getState().open();
    }),
    withFilm(undefined, studioCalls),
  ],
} satisfies Meta<typeof Options>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const camera = canvas.getByRole('combobox', { name: 'Camera' });
    const language = canvas.getByRole('combobox', { name: 'Language' });
    const follow = canvas.getByRole('switch', { name: /follows your voice/ });
    const size = canvas.getByRole('slider', { name: /Text size/ });

    await userEvent.click(canvas.getByRole('button', { name: 'Voice only' }));
    await expect(
      canvas.getByRole('button', { name: 'Voice only' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // points are said freely, so there are no words to follow
    await userEvent.click(canvas.getByRole('button', { name: 'Points' }));
    await expect(follow).not.toBeChecked();
    await userEvent.click(follow);
    await expect(
      canvas.getByRole('button', { name: 'Word for word' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await expect(language).toHaveValue('en');
    await userEvent.selectOptions(language, 'ar');
    await expect(language).toHaveValue('ar');
    await userEvent.selectOptions(language, 'Found from the text');
    await expect(language).toHaveValue('');

    await fireEvent.change(size, { target: { value: '60' } });
    await expect(size).toHaveValue('60');

    await canvas.findByRole('option', { name: 'My phone' });
    await userEvent.selectOptions(camera, 'My phone');
    await expect(camera).toHaveValue('camera-2');
  },
};

export const Screen: Story = {
  decorators: [withDesk({ screen: { name: 'Slot' } })],
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: 'Also records Slot' });

    await userEvent.click(toggle);
    await expect(toggle).toHaveAccessibleName('Also record a screen');
    await userEvent.click(toggle);
    await waitFor(async () =>
      expect(studioCalls.listScreens).toHaveBeenCalled(),
    );
  },
};

export const MoreSettings: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'More settings' }),
    );

    const microphone = canvas.getByRole('combobox', { name: 'Microphone' });
    const ghost = canvas.getByRole('switch', {
      name: 'Show how I sat last time',
    });

    await canvas.findByRole('option', { name: 'Desk microphone' });
    await userEvent.selectOptions(microphone, 'Desk microphone');
    await userEvent.click(canvas.getByRole('button', { name: '5 seconds' }));
    await userEvent.click(ghost);
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Name of the set-up' }),
      'Kitchen',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));

    // the same choices come back together
    await userEvent.selectOptions(microphone, 'The usual one');
    await userEvent.click(canvas.getByRole('button', { name: 'None' }));
    await userEvent.click(ghost);
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: 'Set-up' }),
      'Kitchen',
    );
    await expect(microphone).toHaveValue('microphone-1');
    await expect(ghost).toBeChecked();
    await expect(
      canvas.getByRole('button', { name: '5 seconds' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(
      canvas.getByRole('button', { name: 'Fewer settings' }),
    );
    await expect(ghost).not.toBeInTheDocument();
  },
};

export const WithoutAnAccount: Story = {
  decorators: [withDesk({ deafness: 'No account is connected.' })],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('switch', {
        name: 'Text follows the pace of your voice',
      }),
    ).toHaveAttribute('title', 'No account is connected.');
  },
};

export const WhileRecording: Story = {
  decorators: [withDesk({ phase: 'read' })],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Recording settings' }),
    ).toBeDisabled();
  },
};
