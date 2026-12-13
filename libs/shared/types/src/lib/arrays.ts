/**
 * Extracts the element type (the union of all element types for a tuple) from an array or tuple.
 */
export type ArrayElement<T> = T extends readonly unknown[] ? T[number] : never;

/**
 * Extracts the type from array elements, leaving other types intact.
 */
export type ExtractArrayElementType<T> =
  Exclude<T, UnknownArrayOrTuple> | ArrayElement<Extract<T, UnknownArrayOrTuple>>;

/**
 * Represents any readonly array or tuple shape without depending on package-private
 * helpers from third-party type libraries.
 */
export type UnknownArrayOrTuple = readonly [...unknown[]];
