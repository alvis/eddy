import { createPortal } from 'react-dom';

import { IconButton } from '#components/primitives/IconButton';

import { useRecording, useRecordingStore } from '../stores/use-recording';

import { PrompterText } from './PrompterText';

import type { FC } from 'react';

/** words that a click moves the text */
const WORDS = 3;

/** rows of text in the window */
const ROWS = 4;

/**
 * shows the text in a small window that stays above all others
 * @returns rendered element inside that window, nothing until it is wanted
 */
export const PrompterWindow: FC = () => {
  const popup = useRecording((state) => state.popup);
  const isRunning = useRecording(({ phase }) => phase === 'read');
  const { press, move, setApart } = useRecordingStore().getState();

  return (
    popup &&
    createPortal(
      <div
        className="
          flex h-full flex-col items-center justify-between gap-2 bg-ground/85
          px-6 pt-4 pb-2 window-bar
        ">
        <PrompterText rows={ROWS} />
        <div className="flex flex-none gap-1">
          <IconButton
            icon="previous"
            label="Back a few words"
            onClick={() => {
              move(-WORDS);
            }}
          />
          <IconButton
            icon={isRunning ? 'pause' : 'play'}
            label={isRunning ? 'Stop' : 'Start'}
            onClick={() => void press()}
          />
          <IconButton
            icon="next"
            label="On a few words"
            onClick={() => {
              move(WORDS);
            }}
          />
          <IconButton
            icon="close"
            label="Close this window"
            onClick={() => {
              setApart(false);
            }}
          />
        </div>
      </div>,
      popup.document.body,
    )
  );
};
