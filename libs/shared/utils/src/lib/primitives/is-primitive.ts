import { isObject } from 'lodash-es';
import type { Primitive } from 'type-fest';

/**
 * Determines if the given value is a primitive type.
 *
 * @template T - The type of the value to check.
 * @param {T} value - The value to check.
 * @returns {value is Extract<T, Primitive>} `true` if the value is a primitive type; otherwise, `false`.
 */
export function isPrimitive<T>(value: T): value is Extract<T, Primitive> {
  return !isObject(value);
}
