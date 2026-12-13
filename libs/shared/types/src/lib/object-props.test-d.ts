import { expectTypeOf } from 'expect-type';

import type {
  DistributiveOmit,
  DistributivePick,
  ExtendFieldType,
  MapArraysToElementsType,
  MapPrimitivePropsToArrays,
  NonNullableProps,
  OmitNever,
  PickArraysFromProps,
  PickCommonProps,
  PickPrimitiveProps,
  PrimitiveValuesOf,
  SetNullProps
} from './object-props';

/* -------------------------------------------------------------------------- */
/*  MapPrimitivePropsToArrays                                                  */
/* -------------------------------------------------------------------------- */

interface Sample {
  tags: string;
  id: number | { external: true };
  meta: { a: 1 };
  optional?: string;
}

// Every key: primitives become read-only arrays, unions keep their
// non-primitive members, non-primitive properties are untouched, and the
// optional modifier is preserved.
expectTypeOf<MapPrimitivePropsToArrays<Sample>>().toEqualTypeOf<{
  tags: readonly string[];
  id: { external: true } | readonly number[];
  meta: { a: 1 };
  optional?: readonly (string | undefined)[];
}>();

// A property with no primitive members is passed through unchanged.
expectTypeOf<MapPrimitivePropsToArrays<Sample>['meta']>().toEqualTypeOf<{ a: 1 }>();

// Narrowing `U` transforms only those keys; the rest of `T` is passed through
// unchanged (before the `& Omit<T, U>` clause, siblings were dropped entirely).
expectTypeOf<MapPrimitivePropsToArrays<Sample, 'tags'>>().toEqualTypeOf<{
  tags: readonly string[];
  id: number | { external: true };
  meta: { a: 1 };
  optional?: string;
}>();

/* -------------------------------------------------------------------------- */
/*  NonNullableProps                                                           */
/* -------------------------------------------------------------------------- */

interface Nullable {
  id?: string | null;
  name: string | undefined;
  note?: string;
  readonly slug: string | null;
}

// Selected keys become non-nullable and required; every other property -
// including its `readonly`/optional modifiers - is passed through unchanged.
expectTypeOf<NonNullableProps<Nullable, 'id' | 'name'>>().toEqualTypeOf<{
  id: string;
  name: string;
  note?: string;
  readonly slug: string | null;
}>();

// Default `K` covers every key.
expectTypeOf<NonNullableProps<Nullable>>().toEqualTypeOf<{
  id: string;
  name: string;
  note: string;
  readonly slug: string;
}>();

// A key whose value is only nullish collapses to `never`.
expectTypeOf<NonNullableProps<{ x: null | undefined }>['x']>().toEqualTypeOf<never>();

/* -------------------------------------------------------------------------- */
/*  DistributiveOmit / DistributivePick                                       */
/* -------------------------------------------------------------------------- */

type Shape = { kind: 'a'; a: string } | { kind: 'b'; b: number };

// Omit is applied to each union member rather than to the collapsed union.
expectTypeOf<DistributiveOmit<Shape, 'kind'>>().toEqualTypeOf<{ a: string } | { b: number }>();

// Pick keeps keys that only some members have, and ignores them on the rest.
expectTypeOf<DistributivePick<Shape, 'kind' | 'a'>>().toEqualTypeOf<
  { kind: 'a'; a: string } | { kind: 'b' }
>();

/* -------------------------------------------------------------------------- */
/*  ExtendFieldType / SetNullProps                                            */
/* -------------------------------------------------------------------------- */

expectTypeOf<ExtendFieldType<{ a: string; b: number }, 'a', null>>().toEqualTypeOf<{
  a: string | null;
  b: number;
}>();

expectTypeOf<SetNullProps<{ a: string; b: number }, 'b'>>().toEqualTypeOf<{
  a: string;
  b: number | null;
}>();

// Default `U` covers every key.
expectTypeOf<SetNullProps<{ a: string; b: number }>>().toEqualTypeOf<{
  a: string | null;
  b: number | null;
}>();

/* -------------------------------------------------------------------------- */
/*  MapArraysToElementsType / PickArraysFromProps                             */
/* -------------------------------------------------------------------------- */

interface WithArrays {
  list: string[];
  pair: readonly [string, number];
  mixed: string | number[];
  plain: boolean;
}

// Arrays and tuples become their element types; tuples keep every element type.
expectTypeOf<MapArraysToElementsType<WithArrays>>().toEqualTypeOf<{
  list: string;
  pair: string | number;
  mixed: string | number;
  plain: boolean;
}>();

// Only the array-valued members of each property are kept.
expectTypeOf<PickArraysFromProps<WithArrays>>().toEqualTypeOf<{
  list: string[];
  pair: readonly [string, number];
  mixed: number[];
}>();

/* -------------------------------------------------------------------------- */
/*  OmitNever / PickCommonProps / PickPrimitiveProps / PrimitiveValuesOf      */
/* -------------------------------------------------------------------------- */

expectTypeOf<OmitNever<{ a: string; b: never }>>().toEqualTypeOf<{ a: string }>();

expectTypeOf<PickCommonProps<{ a: 1; b: 2 }, { b: unknown; c: unknown }>>().toEqualTypeOf<{
  b: 2;
}>();

expectTypeOf<PickPrimitiveProps<{ a: string; b: { x: 1 }; c: number }>>().toEqualTypeOf<{
  a: string;
  c: number;
}>();

// `Values` narrows which primitives are kept.
expectTypeOf<PickPrimitiveProps<{ a: string; c: number }, string>>().toEqualTypeOf<{
  a: string;
}>();

expectTypeOf<PrimitiveValuesOf<{ a: string; b: { x: 1 }; c: 2 }>>().toEqualTypeOf<string | 2>();
