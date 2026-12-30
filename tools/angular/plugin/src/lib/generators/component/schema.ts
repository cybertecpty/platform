import type { Schema as NxComponentSchema } from '@nx/angular/src/generators/component/schema';
import type { SetOptional, SetRequired } from 'type-fest';

export interface NgCompGeneratorOptions extends SetOptional<
  SetRequired<NxComponentOptions, 'name'>,
  'path'
> {
  readonly project: string;
}

export type NormalizedNgCompGeneratorOptions = SetRequired<NgCompGeneratorOptions, 'path'>;

/** The `@nx/angular:component` options that `schema.json` lists. */
type NxComponentOptions = Pick<
  NxComponentSchema,
  | 'changeDetection'
  | 'displayBlock'
  | 'export'
  | 'exportDefault'
  | 'inlineStyle'
  | 'inlineTemplate'
  | 'module'
  | 'name'
  | 'ngHtml'
  | 'path'
  | 'prefix'
  | 'selector'
  | 'skipFormat'
  | 'skipImport'
  | 'skipSelector'
  | 'skipTests'
  | 'standalone'
  | 'style'
  | 'type'
  | 'viewEncapsulation'
>;
