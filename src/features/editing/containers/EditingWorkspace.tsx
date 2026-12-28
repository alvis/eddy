import { useState } from 'react';

import { Segments } from '#components/primitives/Segments';

import { useSessionStore } from '#session';

import { useShortcuts } from '../hooks/useShortcuts';

import { Bench } from './Bench';
import { Helpers } from './Helpers';
import { Library } from './Library';
import { Script } from './Script';
import { Timeline } from './Timeline';
import { TimelineToolbar } from './TimelineToolbar';
import { Viewer } from './Viewer';
import { WordCount } from './WordCount';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** screen for cutting the film */
export type EditingWorkspaceProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
>;

const PANELS = [
  { value: 'script', label: 'Script' },
  { value: 'library', label: 'Library' },
  { value: 'helpers', label: 'AI helpers' },
];

/**
 * shows everything that is needed to edit one film
 * @param props props of the component
 * @returns rendered element
 */
export const EditingWorkspace: FC<EditingWorkspaceProps> = (props) => {
  const store = useSessionStore();
  const [panel, setPanel] = useState(() =>
    // there is nothing to read in an empty film
    store.getState().history.film.clips.length > 0 ? 'script' : 'library',
  );

  useShortcuts();

  return (
    <div className="flex h-full flex-col" {...props}>
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label="Script, footage and helpers"
          className="
            flex w-[320px] flex-none flex-col border-r border-line bg-panel
          ">
          <div
            className="
              flex h-10 flex-none items-center justify-between gap-2 border-b
              border-line px-2.5
            ">
            <Segments
              label="Panel"
              options={PANELS}
              value={panel}
              onChoose={setPanel}
            />
            {panel === 'script' && <WordCount />}
          </div>
          {panel === 'script' && <Script />}
          {panel === 'library' && <Library />}
          {panel === 'helpers' && <Helpers />}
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
