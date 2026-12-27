import { createContext, use } from 'react';

import { useStore } from 'zustand';

import { getLayout } from './layouts';
import { selectFilm } from './state';

import type { Film, FilmLayout } from '#film';

import type { SessionActions, SessionState, SessionStore } from './state';

/** store of the film that is open */
export const SessionContext = createContext<SessionStore | null>(null);

/**
 * finds the store of the open film
 * @returns store for reading outside of rendering
 */
export function useSessionStore(): SessionStore {
  const store = use(SessionContext);

  if (!store) {
    throw new Error('this part of the window needs an open film');
  }

  return store;
}

/**
 * reads something from the open film and follows its changes
 * @param select picks what is needed
 * @returns picked value
 */
export function useSession<T>(
  select: (state: SessionActions & SessionState) => T,
): T {
  return useStore(useSessionStore(), select);
}

/**
 * reads the film as it looks now, also while something is dragged
 * @returns film with its layout
 */
export function useFilm(): { film: Film; layout: FilmLayout } {
  const film = useSession(selectFilm);

  return { film, layout: getLayout(film) };
}
