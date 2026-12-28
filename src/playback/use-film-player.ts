import { useEffect, useRef } from 'react';

import { toSeconds } from '#film';

import { getLayout, selectFilm, useSessionStore } from '#session';

import { planPlayback } from './plan';
import { FilmPlayer } from './player';

import type { RefObject } from 'react';

import type { SessionStore } from '#session';

const MILLISECONDS = 1000;

/**
 * plays the open film inside an element
 * @returns ref for the element that shows the picture
 */
export function useFilmPlayer(): RefObject<HTMLDivElement | null> {
  const hostRef = useRef<HTMLDivElement>(null);
  const store = useSessionStore();

  useEffect(() => {
    const show = (): void => {
      const state = store.getState();
      const film = selectFilm(state);
      const plan = planPlayback(film, getLayout(film), state.frame);

      player.show(
        film,
        {
          ...plan,
          decks: plan.decks.filter(
            ({ source }) => state.previews[source.key] === 1,
          ),
        },
        state.isPlaying,
      );
    };

    const player = new FilmPlayer(hostRef.current!, show);
    const unsubscribe = store.subscribe(show);
    const stopClock = runClock(store);

    show();

    return () => {
      unsubscribe();
      stopClock();
      player.close();
    };
  }, [store]);

  return hostRef;
}

/**
 * moves the playhead while the film plays
 * @param store store of the open film
 * @returns way to stop
 */
function runClock(store: SessionStore): () => void {
  let start: { frame: number; time: number } | undefined;
  let last = 0;
  let request = 0;

  const tick = (time: number): void => {
    const state = store.getState();
    const { frame, isPlaying, stopAt, seek, setPlaying } = state;
    const film = selectFilm(state);

    request = requestAnimationFrame(tick);

    if (!isPlaying) {
      start = undefined;

      return;
    }

    // begins to count again when the person moves the playhead
    if (!start || frame !== last) {
      start = { frame, time };
    }

    const seconds = toSeconds(1, film.rate);
    const elapsed = (time - start.time) / MILLISECONDS / seconds;

    last = Math.floor(start.frame + elapsed);

    if (last === frame) {
      return;
    }

    const end = stopAt ?? getLayout(film).frames;

    seek(Math.min(last, end));

    if (last >= end) {
      setPlaying(false);
    }
  };

  request = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(request);
  };
}
