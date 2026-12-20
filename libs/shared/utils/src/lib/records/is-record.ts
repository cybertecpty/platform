import type { UnknownRecord } from 'type-fest';

/**
 * Determines whether a value is a record: a non-null object that is not an array.
 *
 * @param value - The value to check.
 * @returns `true` if the value is a record; otherwise, `false`.
 */
export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
