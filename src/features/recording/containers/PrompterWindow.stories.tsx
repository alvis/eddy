import { expect, spyOn, waitFor, within } from 'storybook/test';

import { withFilm } from '#stories';

import { createStream, studioCalls, withDesk } from '../.stories.fixtures';
import { readSettings } from '../stores/settings';

import { PrompterWindow } from './PrompterWindow';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/PrompterWindow',
  component: PrompterWindow,
  tags: ['autodocs'],
  // a frame stands in for the window, which a browser would block
  beforeEach: () => {
    const frame = document.createElement('iframe');

    frame.title = 'Window of its own';
    frame.style.cssText = 'width: 760px; height: 340px; border: 0';
    document.body.append(frame);

    const popup = frame.contentWindow!;

    spyOn(globalThis, 'open').mockReturnValue(popup);
    spyOn(popup, 'close').mockImplementation(() => {
      popup.dispatchEvent(new PageTransitionEvent('pagehide'));
    });

    return () => {
      frame.remove();
    };
  },
  decorators: [
    withDesk(
      {
        stream: createStream(),
        settings: { ...readSettings().settings, kind: 'talk', countdown: 0 },
      },
      (desk) => {
        desk.getState().setApart(true);
      },
    ),
    withFilm(undefined, studioCalls),
  ],
} satisfies Meta<typeof PrompterWindow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const frame = canvasElement.ownerDocument.querySelector('iframe')!;
    const inside = within(frame.contentDocument!.body);

    await expect(frame.contentDocument!.title).toBe('Text to read');
    await expect(
      frame.contentDocument!.head.querySelectorAll('style, link').length,
    ).toBeGreaterThan(0);

    await userEvent.click(inside.getByRole('button', { name: 'Start' }));
    await expect(
      await inside.findByRole('button', { name: 'Stop' }),
    ).toBeVisible();
    await userEvent.click(
      inside.getByRole('button', { name: 'On a few words' }),
    );
    await userEvent.click(
      inside.getByRole('button', { name: 'On a few words' }),
    );
    await userEvent.click(
      inside.getByRole('button', { name: 'Back a few words' }),
    );
    // three words were said, so the fourth is next
    await expect(inside.getByText('used')).toBeVisible();
    await userEvent.click(
      inside.getByRole('button', { name: 'Close this window' }),
    );
    await waitFor(async () =>
      expect(inside.queryByRole('button', { name: 'Stop' })).toBeNull(),
    );
  },
};
