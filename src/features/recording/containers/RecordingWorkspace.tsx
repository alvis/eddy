import { useEffect, useState } from 'react';

import { useSessionStore } from '#session';

import { createRecordingStore } from '../stores/recording-store';
import { RecordingContext } from '../stores/use-recording';

import { RecordingDesk } from './RecordingDesk';

import type { FC } from 'react';

import type { Capture } from '../capture';

import type { RecordingDeskProps } from './RecordingDesk';

/** screen for recording the lines of a film */
export type RecordingWorkspaceProps = RecordingDeskProps & {
  /** way to cameras and microphones, the real ones unless told otherwise */
  capture?: Capture;
};

/**
 * opens camera and microphone as long as the screen is open
 * @param props props of the component
 * @param props.capture way to cameras and microphones
 * @returns rendered element
 */
export const RecordingWorkspace: FC<RecordingWorkspaceProps> = ({
  capture,
  ...divProps
}) => {
  const session = useSessionStore();
  const [store] = useState(() => createRecordingStore(session, capture));

  useEffect(() => store.getState().connect(), [store]);

  return (
    <RecordingContext value={store}>
      <RecordingDesk {...divProps} />
    </RecordingContext>
  );
};
