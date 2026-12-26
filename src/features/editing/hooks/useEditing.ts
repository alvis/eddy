import { createContext, use } from 'react';

import { useStore } from 'zustand';

import { getLayout } from '../stores/layouts';
import { selectFilm } from '../stores/state';

import type { Film, FilmLayout } from '#film';

import type {
  EditingActions,
  EditingState,
  EditingStore,
} from '../stores/state';

/** store of the film that is open */
export const EditingContext = createContext<EditingStore | null>(null);

/**
 * finds the store of the open film
 * @returns store for reading outside of rendering
 */
export function useEditingStore(): EditingStore {
  const store = use(EditingContext);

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
export function useEditing<T>(
  select: (state: EditingActions & EditingState) => T,
): T {
  return useStore(useEditingStore(), select);
}

/**
 * reads the film as it looks now, also while something is dragged
 * @returns film with its layout
 */
export function useFilm(): { film: Film; layout: FilmLayout } {
  const film = useEditing(selectFilm);

  return { film, layout: getLayout(film) };
}
