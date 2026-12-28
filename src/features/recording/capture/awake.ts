/**
 * keeps the display on while somebody reads from it
 * @returns way to let it sleep again
 */
export function keepAwake(): () => void {
  // refused while the window is covered, and then the display does not matter
  const lock = navigator.wakeLock.request('screen').catch(() => undefined);

  return () => {
    void lock.then(async (held) => held?.release());
  };
}
