import { expectTypeOf } from 'expect-type';

import type { ArrayElement, ExtractArrayElementType, UnknownArrayOrTuple } from './arrays';

/* -------------------------------------------------------------------------- */
/*  ArrayElement                                                              */
/* -------------------------------------------------------------------------- */

expectTypeOf<ArrayElement<string[]>>().toEqualTypeOf<string>();
expectTypeOf<ArrayElement<readonly number[]>>().toEqualTypeOf<number>();

// A tuple yields the union of all its element types, not just the first.
expectTypeOf<ArrayElement<[string, number]>>().toEqualTypeOf<string | number>();

// Non-arrays yield `never`.
expectTypeOf<ArrayElement<string>>().toEqualTypeOf<never>();

/* -------------------------------------------------------------------------- */
/*  ExtractArrayElementType                                                   */
/* -------------------------------------------------------------------------- */

expectTypeOf<ExtractArrayElementType<string | number[]>>().toEqualTypeOf<string | number>();
expectTypeOf<ExtractArrayElementType<boolean>>().toEqualTypeOf<boolean>();

/* -------------------------------------------------------------------------- */
/*  UnknownArrayOrTuple                                                       */
/* -------------------------------------------------------------------------- */

expectTypeOf<string[]>().toExtend<UnknownArrayOrTuple>();
expectTypeOf<readonly [1, 2]>().toExtend<UnknownArrayOrTuple>();
expectTypeOf<string>().not.toExtend<UnknownArrayOrTuple>();
