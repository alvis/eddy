import { useEditingStore } from './useEditing';

import type { Edit } from '#film';

/**
 * changes the film while a slider moves, as one step at the end
 * @returns handlers for a slider
 */
export function useDraftEdit(): {
  tryEdit: (edit: Edit) => void;
  keep: () => void;
} {
  const { tryEdits, finishDraft } = useEditingStore().getState();

  return {
    tryEdit: (edit) => {
      tryEdits([edit]);
    },
    keep: () => {
      finishDraft(true);
    },
  };
}
