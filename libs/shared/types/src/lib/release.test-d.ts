import { expectTypeOf } from 'expect-type';

import type { ReleaseManifest } from './release';

/* -------------------------------------------------------------------------- */
/*  ReleaseManifest                                                            */
/* -------------------------------------------------------------------------- */

// A fully readonly record of strings; every key is required. The
// literal mirror guards against accidental widening of a value type.
expectTypeOf<ReleaseManifest>().toEqualTypeOf<{
  readonly author: string;
  readonly project: string;
  readonly sourceCommit: string;
  readonly releaseDate: string;
  readonly version: string;
}>();

// A plain object without `author` is not assignable to the manifest.
expectTypeOf<{
  project: string;
  sourceCommit: string;
  releaseDate: string;
  version: string;
}>().not.toExtend<ReleaseManifest>();
