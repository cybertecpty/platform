import { pick } from 'lodash-es';

/**
 * Creates a new array of objects by picking specified keys from each object in the input collection.
 *
 * @template T - The type of objects in the input collection.
 * @template K - The keys to pick from each object.
 */
export function pickByKeys<T extends object, K extends keyof T>(
  collection: T[],
  ...keys: K[]
): Array<Pick<T, K>> {
  return collection.map(obj => pick(obj, keys));
}
