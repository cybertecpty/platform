import { expectTypeOf } from 'expect-type';

import type { AggregatedData, AggregatedValue } from './aggregation';

/* -------------------------------------------------------------------------- */
/*  AggregatedValue                                                           */
/* -------------------------------------------------------------------------- */

// A union of literals becomes one array of the union, not a union of arrays.
expectTypeOf<AggregatedValue<'a' | 'b'>>().toEqualTypeOf<readonly ('a' | 'b')[]>();

// Arrays and tuples are left as they are.
expectTypeOf<AggregatedValue<string[]>>().toEqualTypeOf<string[]>();
expectTypeOf<AggregatedValue<readonly [1, 2]>>().toEqualTypeOf<readonly [1, 2]>();

/* -------------------------------------------------------------------------- */
/*  AggregatedData                                                            */
/* -------------------------------------------------------------------------- */

interface Row {
  status: 'open' | 'closed';
  ids: number[];
  owner: string;
}

expectTypeOf<AggregatedData<Row>>().toEqualTypeOf<{
  status: readonly ('open' | 'closed')[];
  ids: number[];
  owner: readonly string[];
}>();

// Narrowing `Keys` restricts the result to those keys.
expectTypeOf<AggregatedData<Row, 'owner'>>().toEqualTypeOf<{ owner: readonly string[] }>();
