import { mergeWith } from 'lodash-es';
import type { MergeDeep } from 'type-fest';

/**
 * Merges two objects together using lodash merge,
 * but concatenates arrays instead of replacing them
 */
export function concatMerge<T extends object, U extends object>(
  target: T,
  source: U
): MergeDeep<T, U, { arrayMergeMode: 'spread' }> {
  return mergeWith({}, target, source, (targetValue: unknown, srcValue: unknown) => {
    return Array.isArray(targetValue) ? targetValue.concat(srcValue) : undefined;
  }) as MergeDeep<T, U, { arrayMergeMode: 'spread' }>;
}
