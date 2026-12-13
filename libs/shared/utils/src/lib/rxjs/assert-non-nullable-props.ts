import type { NonNullableProps } from '@cybertecpty/types';
import { isNil } from 'lodash-es';
import { filter } from 'rxjs';

/**
 * Ensures that the specified properties of any object passing through an
 * observable stream are neither `null` or `undefined`.
 */
export function assertNonNullableProps<T, K extends keyof T>(...props: Array<K>) {
  return filter((obj: T): obj is T & NonNullableProps<T, K> => {
    for (const prop of props) {
      if (isNil(obj[prop])) {
        throw new Error(
          `Attempting to use nullable value for "${String(
            prop
          )}" property where non-nullable value is expected!`
        );
      }
    }

    return true;
  });
}
