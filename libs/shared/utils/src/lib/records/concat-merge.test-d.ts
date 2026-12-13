import { expectTypeOf } from 'expect-type';

import { concatMerge } from './concat-merge';

/* arrays of differing element types merge into a union element type */
expectTypeOf(concatMerge({ ids: [1] }, { ids: ['a'] }).ids).toEqualTypeOf<Array<number | string>>();

/* keys that exist on only one side are kept */
expectTypeOf(concatMerge({ a: [1] }, { b: 'x' })).toEqualTypeOf<{ a: number[]; b: string }>();

/* an overwritten non-array property takes the source type */
expectTypeOf(concatMerge({ a: 'x' }, { a: 1 }).a).toEqualTypeOf<number>();
