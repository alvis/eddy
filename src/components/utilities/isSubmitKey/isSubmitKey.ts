import type { KeyboardEvent } from 'react';

/**
 * tells whether a key sends what is written in a field with several lines
 * @param event key that was pressed
 * @returns false for a new line, and while a word is put together from several keys, as in Japanese
 */
export function isSubmitKey(event: KeyboardEvent): boolean {
  return (
    event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
  );
}
