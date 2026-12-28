import { useEffect, useState } from 'react';

import { EditingWorkspace } from '#features/editing';
import { FilmList } from '#features/films';

import type { FC } from 'react';

import type { FilmSummary, OpenedFilm, StudioBridge } from '#bridge';

/** app with its way to the desktop side */
export type AppProps = {
  bridge: StudioBridge;
};

/**
 * shows all films, or the one that is open
 * @param props props of the component
 * @param props.bridge calls to the desktop side
 * @returns rendered element
 */
export const App: FC<AppProps> = ({ bridge }) => {
  const [films, setFilms] = useState<FilmSummary[]>([]);
  const [opened, setOpened] = useState<OpenedFilm>();

  useEffect(() => {
    // looks again each time a film is closed, as it may have changed
    if (!opened) {
      void bridge.listFilms().then(setFilms);
    }
  }, [bridge, opened]);

  return opened ? (
    <EditingWorkspace
      key={opened.id}
      bridge={bridge}
      opened={opened}
      onLeave={() => {
        setOpened(undefined);
      }}
    />
  ) : (
    <div className="flex h-full flex-col">
      <div className="h-[46px] flex-none window-bar" />
      <FilmList
        films={films}
        onCreate={(name) => {
          void bridge.createFilm(name).then(setOpened);
        }}
        onOpen={(id) => {
          void bridge.openFilm(id).then(setOpened);
        }}
      />
    </div>
  );
};
