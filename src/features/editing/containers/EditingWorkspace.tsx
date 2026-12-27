import { useState } from 'react';

import { Segments } from '#components/primitives/Segments';

import { useShortcuts } from '../hooks/useShortcuts';

import { Bench } from './Bench';
import { Helpers } from './Helpers';
import { Library } from './Library';
import { Timeline } from './Timeline';
import { TimelineToolbar } from './TimelineToolbar';
import { Viewer } from './Viewer';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** screen for cutting the film */
export type EditingWorkspaceProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
>;

const PANELS = [
  { value: 'library', label: 'Library' },
  { value: 'helpers', label: 'AI helpers' },
];

/**
 * shows everything that is needed to edit one film
 * @param props props of the component
 * @returns rendered element
 */
export const EditingWorkspace: FC<EditingWorkspaceProps> = (props) => {
  const [panel, setPanel] = useState('library');

  useShortcuts();

  return (
    <div className="flex h-full flex-col" {...props}>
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
    </div>
  );
};
