import { isNil } from 'lodash-es';
import { filter } from 'rxjs';

/**
 * Ensures that all values passing through the observable stream
 * are neither `null` nor `undefined`.
 */
export function assertNonNullable<T>() {
  return filter((value: T): value is NonNullable<T> => {
    if (isNil(value)) {
      throw new Error('Attempting to use nullable value where non-nullable value is expected!');
    }

    return true;
  });
}
