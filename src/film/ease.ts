/** factor of the smoothstep curve 3x² - 2x³ */
const SMOOTHSTEP_FACTOR = 3;

/**
 * keeps a share between 0 and 1
 * @param value share to limit
 * @returns share inside the limits
 */
export function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * moves from 0 to 1 between two points, with a gentle start and end
 * @param from value that still gives 0
 * @param to value that gives 1
 * @param value value to place between them
 * @returns eased share
 */
export function smoothstep(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from));

  return share ** 2 * (SMOOTHSTEP_FACTOR - 2 * share);
}
