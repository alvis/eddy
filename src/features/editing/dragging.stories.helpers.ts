import { fireEvent } from 'storybook/test';

/** button of the mouse that is held while dragging */
const PRIMARY = { button: 0, buttons: 1 };

/**
 * drags something the way a person does, in more than one move
 * @param element where the pointer goes down
 * @param distance how far it moves, in pixels
 * @param distance.x to the right
 * @param distance.y down
 * @param options how it ends
 * @param options.isCanceled whether Escape is pressed instead of letting go
 */
export async function drag(
  element: Element,
  distance: { x: number; y?: number },
  options: { isCanceled?: boolean } = {},
): Promise<void> {
  const { left, top, width, height } = element.getBoundingClientRect();
  const from = { clientX: left + width / 2, clientY: top + height / 2 };
  const { x, y = 0 } = distance;

  await fireEvent.pointerDown(element, { ...PRIMARY, ...from });

  for (const share of [1 / 2, 1]) {
    await fireEvent.pointerMove(document, {
      ...PRIMARY,
      clientX: from.clientX + x * share,
      clientY: from.clientY + y * share,
    });
  }

  if (options.isCanceled) {
    await fireEvent.keyDown(document, { key: 'Shift' });
    await fireEvent.keyDown(document, { key: 'Escape' });
  }

  await fireEvent.pointerUp(document);
}
