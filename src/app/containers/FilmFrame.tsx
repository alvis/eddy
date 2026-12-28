import { useEffect, useState } from 'react';

import { useKeys } from '#components/hooks/useKeys';
import { AssistantPanel } from '#features/assistant';

import { createSessionStore, SessionContext, useSession } from '#session';

import { WORKSPACES } from '../workspaces';

import { ExportDialog } from './ExportDialog';
import { Notice } from './Notice';
import { TopBar } from './TopBar';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { OpenedFilm, StudioBridge } from '#bridge';

/** film with the way to the desktop side */
export type FilmFrameProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  opened: OpenedFilm;
  bridge: StudioBridge;
  /** goes back to all films */
  onLeave: () => void;
};

/**
 * shows an open film in the screen that is chosen at the top
 * @param props props of the component
 * @param props.opened film with its folder
 * @param props.bridge calls to the desktop side
 * @param props.onLeave goes back to all films
 * @returns rendered element
 */
export const FilmFrame: FC<FilmFrameProps> = ({
  opened,
  bridge,
  onLeave,
  ...divProps
}) => {
  const [store] = useState(() => createSessionStore(opened, bridge));
  const { connect, importFiles, undo, redo } = store.getState();

  useEffect(() => connect(), [connect]);
  useKeys(({ key, shiftKey, metaKey, ctrlKey }) =>
    (metaKey || ctrlKey) && key.toLowerCase() === 'z'
      ? shiftKey
        ? redo
        : undo
      : undefined,
  );

  return (
    <SessionContext value={store}>
      <div
        className="flex h-full flex-col"
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          void importFiles(
            [...event.dataTransfer.files].map(bridge.getDroppedPath),
          );
        }}
        {...divProps}>
        <TopBar onLeave={onLeave} />
        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1">
            <CurrentScreen />
          </div>
          <Assistant />
        </div>
        <ExportDialog />
        <Notice />
      </div>
    </SessionContext>
  );
};

/**
 * shows the screen that is chosen
 * @returns rendered element
 */
const CurrentScreen: FC = () => {
  const workspace = useSession((state) => state.workspace);

  return WORKSPACES.find(({ value }) => value === workspace)!.render?.();
};

/**
 * shows Eddy beside every screen, unless the person needs the room
 * @returns rendered element, nothing when it is hidden
 */
const Assistant: FC = () =>
  useSession(({ isAssistantOpen }) => isAssistantOpen) && <AssistantPanel />;
