import { useEffect, useEffectEvent } from 'react';

/** fields where a key writes something, and dialogs, which have keys of their own */
const TAKEN =
  'input:not([type="range"]), textarea, select, [contenteditable], dialog';

/**
 * runs commands from the keyboard, except where a key means something else
 * @param findCommand finds what a key does, nothing when it has no meaning
 */
export function useKeys(
  findCommand: (event: KeyboardEvent) => (() => void) | undefined,
): void {
  const find = useEffectEvent(findCommand);

  useEffect(() => {
    // a clicked button keeps the focus, yet Space is meant for the film then
    let clicked: Element | null = null;

    const point = (event: PointerEvent): void => {
      clicked = (event.target as Element).closest('button');
    };

    const press = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') {
        clicked = null;
      }

      const target = event.target as Element;
      const button = target.closest('button');
      const isOnButton =
        button && button !== clicked && [' ', 'Enter'].includes(event.key);
      const isOnSlider =
        target.matches('input') && event.key.startsWith('Arrow');

      if (target.closest(TAKEN) || isOnButton || isOnSlider) {
        return;
      }

      const command = find(event);

      if (!command) {
        return;
      }

      event.preventDefault();
      command();
    };

    document.addEventListener('pointerdown', point);
    document.addEventListener('keydown', press);

    return () => {
      document.removeEventListener('pointerdown', point);
      document.removeEventListener('keydown', press);
    };
  }, []);
}
