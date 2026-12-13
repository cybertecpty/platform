import type { Primitive } from 'type-fest';

/**
 * Checks if any of the specified search values are present in the given array.
 *
 * @param {readonly Primitive[]} array - The array of primitive values to search within.
 * @param {...Primitive[]} searchValues - The values to search for within the array.
 * @returns {boolean} `true` if any of the search values are found in the array; otherwise, `false`.
 */
export function arrayContains(
  array: readonly Primitive[],
  ...searchValues: readonly Primitive[]
): boolean {
  return array.some(arrValue => searchValues.includes(arrValue));
}
