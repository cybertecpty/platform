import type { Primitive, Simplify, ValueOf } from 'type-fest';
import type { ExtractArrayElementType, UnknownArrayOrTuple } from './arrays';

/**
 * `DistributiveOmit` is a utility type that performs an `Omit` operation on each member
 * of a union type `T`, removing the specified keys `K` from each member.
 *
 * It distributes the `Omit` operation over each constituent type of the union `T`.
 *
 * @template T - The union type to operate on.
 * @template K - The keys to omit from each type in the union.
 *
 * Example:
 * type A = { a: string, b: number };
 * type B = { a: string, c: boolean };
 * type C = { a: string, d: Date };
 *
 * type Union = A | B | C;
 * type OmittedUnion = DistributiveOmit<Union, 'a'>;
 * // OmittedUnion will be { b: number } | { c: boolean } | { d: Date }
 */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * `DistributivePick` is a utility type that performs a `Pick` operation on each member
 * of a union type `T`, retaining only the specified keys `K` from each member.
 *
 * It distributes the `Pick` operation over each constituent type of the union `T`.
 *
 * @template T - The union type to operate on.
 * @template K - The keys to pick from each type in the union.
 *
 * Example:
 * type A = { a: string, b: number };
 * type B = { a: string, c: boolean };
 * type C = { a: string, d: Date };
 *
 * type Union = A | B | C;
 * type PickedUnion = DistributivePick<Union, 'a'>;
 * // PickedUnion will be { a: string } | { a: string } | { a: string }
 */
export type DistributivePick<T, K extends PropertyKey> = T extends unknown
  ? Pick<T, K & keyof T>
  : never;

/**
 * Extends the type of a specific field within an object type `T`.
 * It allows extending the original type of the specified field
 * to also include a new type `V`.
 *
 * @template T - The original object type.
 * @template U - The key of the field to be extended.
 * @template V - The new type to also include in the original type.
 */
export type ExtendFieldType<T, U extends keyof T, V> = {
  [Key in keyof T]: Key extends U ? T[Key] | V : T[Key];
};

/**
 * Maps properties of an object type `T` to their element types if their values are of type `UnknownArrayOrTuple`.
 * The resulting type contains properties where arrays or tuples are mapped to their element types, leaving other types unchanged.
 *
 * @template T - The original object type.
 * @template U - The keys of properties to be considered, defaulting to all keys of `T`.
 */
export type MapArraysToElementsType<T, U extends keyof T = keyof T> = {
  [Key in U]: ExtractArrayElementType<T[Key]>;
};

/**
 * Maps the primitive-valued members of the properties `U` of `T` to read-only
 * arrays of that primitive, leaving non-primitive members untouched. Keys of `T`
 * outside `U` are passed through unchanged.
 *
 * @template T - The object type to transform.
 * @template U - The keys to transform; defaults to every key of `T`.
 *
 * @example
 * type In = { tags: string; id: number | { external: true }; meta: { a: 1 } };
 * type Out = MapPrimitivePropsToArrays<In>;
 * //   ^? { tags: readonly string[];
 * //        id: { external: true } | readonly number[];
 * //        meta: { a: 1 } }
 *
 * @remarks
 * An optional property carries `undefined` in its type, and `undefined` is a
 * {@link Primitive}, so `foo?: string` becomes `foo?: readonly (string | undefined)[]`.
 */
export type MapPrimitivePropsToArrays<T, U extends keyof T = keyof T> = Simplify<
  {
    [Key in U]: [Extract<T[Key], Primitive>] extends [never]
      ? // No primitive members: leave the property untouched.
        T[Key]
      : // Keep the non-primitive members; collapse the primitive ones into a
        // read-only array.
        Exclude<T[Key], Primitive> | readonly Extract<T[Key], Primitive>[];
  } & Omit<T, U>
>;

/**
 * Makes the values of the properties `K` of `T` non-nullable and required,
 * leaving every other property of `T` unchanged. `K` defaults to every key
 * of `T`.
 *
 * @template T - The object type to transform.
 * @template K - The keys to make non-nullable and required.
 *
 * @example
 * type In = { id?: string | null; name: string | undefined; note?: string };
 * type Out = NonNullableProps<In, 'id' | 'name'>;
 * //   ^? { id: string; name: string; note?: string }
 */
export type NonNullableProps<T, K extends keyof T = keyof T> = Simplify<
  Omit<T, K> & {
    [P in K]-?: NonNullable<T[P]>;
  }
>;

/**
 * Omits properties with values of type `never` from an object type `T`.
 * The resulting type contains only those properties whose values are not of type `never`.
 *
 * @template T - The original object type.
 */
export type OmitNever<T> = {
  [K in keyof T as T[K] extends never ? never : K]: T[K];
};

/**
 * Picks properties from an object type `T` that have values of type `UnknownArrayOrTuple`.
 * The resulting type contains only those properties whose values are arrays or tuples.
 *
 * @template T - The original object type.
 */
export type PickArraysFromProps<T> = OmitNever<{
  [Key in keyof T]: Extract<T[Key], UnknownArrayOrTuple> extends never
    ? never
    : Extract<T[Key], UnknownArrayOrTuple>;
}>;

/**
 * Picks properties from an object type `T` that are common with the keys of another object type `U`.
 * The resulting type contains only those properties shared between `T` and `U`.
 *
 * @template T - The original object type.
 * @template U - The object type whose keys are used for picking common properties.
 */
export type PickCommonProps<T, U> = OmitNever<{
  [Key in keyof T]: Key extends keyof U ? T[Key] : never;
}>;

/**
 * Picks properties from an object type `BaseType` whose values match the specified `Primitive` type.
 * The resulting type contains only those properties with primitive values.
 *
 * @template BaseType - The original object type.
 * @template Values - The primitive type to match against, defaulting to the general `Primitive` type.
 */
export type PickPrimitiveProps<BaseType, Values extends Primitive = Primitive> = OmitNever<{
  [Key in keyof BaseType]: BaseType[Key] extends Values ? BaseType[Key] : never;
}>;

/**
 * Extracts primitive values from the properties of an object type `T`.
 * The resulting type contains only those values that match the `Primitive` type.
 *
 * @template T - The original object type.
 */
export type PrimitiveValuesOf<T> = Extract<ValueOf<T>, Primitive>;

/**
 * Sets specific properties of an object type `T` to be nullable (or `null`).
 * The properties to be set as nullable are specified by the type parameter `U`.
 * By default, it sets all properties of `T` to be nullable.
 *
 * @template T - The original object type.
 * @template U - The keys of properties to be set as nullable, defaulting to all keys of `T`.
 */
export type SetNullProps<T, U extends keyof T = keyof T> = {
  [Key in keyof T]: Key extends U ? T[Key] | null : T[Key];
};
