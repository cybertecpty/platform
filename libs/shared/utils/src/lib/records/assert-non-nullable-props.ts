import type { NonNullableProps } from '@cybertecpty/types';
import { isNil } from 'lodash-es';

/**
 * Narrows `obj` so that the properties in `keys` are present and non-nullable.
 *
 * @throws when one of them is missing, `null` or `undefined`.
 */
export function assertNonNullableProps<T extends object, K extends keyof T>(
  obj: T,
  ...keys: K[]
): obj is T & NonNullableProps<T, K> {
  for (const key of keys) {
    if (isNil(obj[key])) {
      throw new Error(
        `Attempting to use nullable value for "${String(key)}" property where non-nullable value is expected!`
      );
    }
  }

  return true;
}
