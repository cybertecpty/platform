import type { ExtractArrayElementType, UnknownArrayOrTuple } from './arrays';

/**
 * Represents aggregated data where each property in the resulting object
 * corresponds to a key in the original data and holds the aggregated value
 * for that key.
 *
 * @template Data - The original data type.
 * @template Keys - The keys to be aggregated, defaulting to all keys in Data.
 */
export type AggregatedData<Data, Keys extends keyof Data = keyof Data> = {
  [Key in Keys]: AggregatedValue<Data[Key]>;
};

/**
 * Represents an aggregated value derived from a type `T`.
 * If `T` is an array or tuple, the aggregated value is `T`.
 * If `T` is not an array or tuple, the aggregated value is a readonly array
 * containing the individual elements of `T`, excluding any nested arrays or tuples.
 *
 * Each side of the `extends` clause is wrapped in square brackets so the conditional
 * does not distribute over unions: `'a' | 'b'` becomes `readonly ('a' | 'b')[]`
 * rather than `readonly 'a'[] | readonly 'b'[]`.
 *
 * @template T - The original type to be aggregated.
 * @see https://www.typescriptlang.org/docs/handbook/2/conditional-types.html#distributive-conditional-types
 */
export type AggregatedValue<T> = [T] extends [UnknownArrayOrTuple]
  ? T
  : readonly ExtractArrayElementType<T>[];
