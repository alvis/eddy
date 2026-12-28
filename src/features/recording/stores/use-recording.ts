import { createContext, use } from 'react';

import { useStore } from 'zustand';

import type { RecordingActions, RecordingState, RecordingStore } from './state';

/** store of the recording desk */
export const RecordingContext = createContext<RecordingStore | null>(null);

/**
 * finds the store of the recording desk
 * @returns store for reading outside of rendering
 */
export function useRecordingStore(): RecordingStore {
  const store = use(RecordingContext);

  if (!store) {
    throw new Error('this part of the window needs a recording desk');
  }

  return store;
}

/**
 * reads something from the recording desk and follows its changes
 * @param select picks what is needed
 * @returns picked value
 */
export function useRecording<T>(
  select: (state: RecordingActions & RecordingState) => T,
): T {
  return useStore(useRecordingStore(), select);
}
