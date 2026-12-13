/**
 * Selects a random integer between min and max (both inclusive).
 * Fractional bounds are narrowed to the integers inside them.
 *
 * @param min Minimum for range
 * @param max Maximum for range
 * @returns Random integer within the chosen range
 */
export function randomInteger(min: number, max: number): number {
  const lower = Math.ceil(min);
  const upper = Math.floor(max);

  return Math.floor(Math.random() * (upper - lower + 1)) + lower;
}
