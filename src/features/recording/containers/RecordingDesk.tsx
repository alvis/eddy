import { useRecordingKeys } from '../hooks/useRecordingKeys';

import { ControlBar } from './ControlBar';
import { LineList } from './LineList';
import { Options } from './Options';
import { PrompterWindow } from './PrompterWindow';
import { Stage } from './Stage';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** everything that is needed to record */
export type RecordingDeskProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
>;

/**
 * shows the lines beside the camera and its controls
 * @param props props of the component
 * @returns rendered element
 */
export const RecordingDesk: FC<RecordingDeskProps> = (props) => {
  useRecordingKeys();

  return (
    <div className="flex h-full" {...props}>
      <LineList />
      <main className="flex min-w-0 flex-1 flex-col">
        <Stage />
        <ControlBar />
        <Options />
      </main>
      <PrompterWindow />
    </div>
  );
};
