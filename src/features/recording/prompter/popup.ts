import { PROMPTER_WINDOW } from '#bridge';

/** size of the window in pixels, wide enough for a row and low enough for the lens */
const FEATURES = 'popup,width=760,height=340';

/**
 * opens a window for the text, which looks like this one
 * @param onClose called when the person closes it
 * @returns empty window
 */
export function openPopup(onClose: () => void): Window {
  const popup = window.open('about:blank', PROMPTER_WINDOW, FEATURES)!;
  const styles = document.querySelectorAll('style, link[rel="stylesheet"]');

  popup.document.title = 'Text to read';
  popup.document.body.style.background = 'transparent';
  popup.document.head.append(
    ...[...styles].map((style) => popup.document.importNode(style, true)),
  );
  popup.addEventListener('pagehide', onClose);

  return popup;
}
