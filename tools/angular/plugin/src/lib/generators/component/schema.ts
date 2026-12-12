import type { Schema as NxComponentSchema } from '@nx/angular/src/generators/component/schema';
import type { SetOptional, SetRequired } from 'type-fest';

export interface NgCompGeneratorOptions extends SetOptional<
  SetRequired<NxComponentSchema, 'name'>,
  'path'
> {
  readonly project: string;
}

export type NormalizedNgCompGeneratorOptions = SetRequired<NgCompGeneratorOptions, 'path'>;
