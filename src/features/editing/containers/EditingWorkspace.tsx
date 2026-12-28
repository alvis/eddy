import { useEffect, useState } from 'react';

import { IconButton } from '#components/primitives/IconButton';
import { Segments } from '#components/primitives/Segments';

import {
  EditingContext,
  useEditing,
  useEditingStore,
} from '../hooks/useEditing';
import { useShortcuts } from '../hooks/useShortcuts';
import { createEditingStore } from '../stores/editing-store';

import { Bench } from './Bench';
import { ExportDialog } from './ExportDialog';
import { Helpers } from './Helpers';
import { Library } from './Library';
import { Timeline } from './Timeline';
import { TimelineToolbar } from './TimelineToolbar';
import { TopBar } from './TopBar';
import { Viewer } from './Viewer';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { OpenedFilm, StudioBridge } from '#bridge';

/** film with the way to the desktop side */
export type EditingWorkspaceProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  opened: OpenedFilm;
  bridge: StudioBridge;
  /** goes back to all films */
  onLeave: () => void;
};

const PANELS = [
  { value: 'library', label: 'Library' },
  { value: 'helpers', label: 'AI helpers' },
];

/**
 * shows everything that is needed to edit one film
 * @param props props of the component
 * @param props.opened film with its folder
 * @returns rendered element
 */
export const EditingWorkspace: FC<EditingWorkspaceProps> = ({
  opened,
  ...frameProps
}) => {
  const { bridge } = frameProps;
  const [store] = useState(() => createEditingStore(opened, bridge));

  useEffect(() => store.getState().connect(), [store]);

  return (
    <EditingContext value={store}>
      <WorkspaceFrame {...frameProps} />
    </EditingContext>
  );
};

/**
 * arranges the parts of the workspace and takes files that are dropped
 * @param props props of the component
 * @param props.bridge calls to the desktop side
 * @param props.onLeave goes back to all films
 * @returns rendered element
 */
const WorkspaceFrame: FC<Omit<EditingWorkspaceProps, 'opened'>> = ({
  bridge,
  onLeave,
  ...divProps
}) => {
  const [panel, setPanel] = useState('library');
  const notice = useEditing((state) => state.notice);
  const { importFiles, dismissNotice } = useEditingStore().getState();

  useShortcuts();

  return (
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
        <aside
          aria-label="Footage and helpers"
          className="
            flex w-[320px] flex-none flex-col border-r border-line bg-panel
          ">
          <div
            className="
              flex h-10 flex-none items-center border-b border-line px-3
            ">
            <Segments
              label="Panel"
              options={PANELS}
              value={panel}
              onChoose={setPanel}
            />
          </div>
          {panel === 'library' ? <Library /> : <Helpers />}
        </aside>
        <main className="flex min-w-0 flex-1 flex-col">
          <Viewer />
          <Bench />
        </main>
      </div>
      <section
        aria-label="Layers"
        className="flex max-h-[45%] flex-none flex-col bg-ground">
        <TimelineToolbar />
        <Timeline />
      </section>
      <ExportDialog onShowFile={(path) => void bridge.showFile(path)} />
      {notice && (
        <div
          className="
            fixed right-4 bottom-4 z-60 flex max-w-[420px] items-start gap-2
            rounded-[10px] border border-edge bg-raised py-2 pr-2 pl-4 shadow-xl
          "
          role="alert">
          <p className="max-h-40 overflow-y-auto py-1.5 wrap-break-word">
            {notice}
          </p>
          <IconButton icon="close" label="Dismiss" onClick={dismissNotice} />
        </div>
      )}
    </div>
  );
};
