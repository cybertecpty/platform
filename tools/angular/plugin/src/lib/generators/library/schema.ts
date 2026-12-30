import type {
  FrontendLibType,
  NormalizedNxProjectOptions,
  NxProjectOptions
} from '@cybertecpty/nx-types';
import type { Schema } from '@nx/angular/src/generators/library/schema';
import type { SetRequired, Simplify } from 'type-fest';
import type { NgUnitTestRunner } from '../../types/ng-unit-test-runner';

export type NgLibGeneratorOptions = Simplify<
  // Only what `schema.json` lists is picked, so a new upstream option is not accepted unnoticed.
  // `directory` is derived from the project options, and `unitTestRunner` is redeclared below to
  // remove Jest.
  Pick<
    Schema,
    | 'addModuleSpec'
    | 'buildable'
    | 'changeDetection'
    | 'compilationMode'
    | 'displayBlock'
    | 'enableTypedLinting'
    | 'flat'
    | 'importPath'
    | 'inlineStyle'
    | 'inlineTemplate'
    | 'lazy'
    | 'linter'
    | 'parent'
    | 'prefix'
    | 'publishable'
    | 'routing'
    | 'selector'
    | 'skipFormat'
    | 'skipModule'
    | 'skipPackageJson'
    | 'skipSelector'
    | 'skipTests'
    | 'skipTsConfig'
    | 'standalone'
    | 'strict'
    | 'style'
    | 'viewEncapsulation'
  > &
    // `platform` is hard-coded to 'frontend', and `domain` is required: a frontend library is placed
    // under `libs/<domain>/` (ADR 0009).
    Pick<
      NxProjectOptions<'frontend', FrontendLibType>,
      'app' | 'group' | 'name' | 'tags' | 'type'
    > & {
      domain: string;
      unitTestRunner: NgUnitTestRunner;
    }
>;

export type NormalizedNgLibGeneratorOptions = SetRequired<NgLibGeneratorOptions, 'unitTestRunner'> &
  NormalizedNxProjectOptions<'frontend', FrontendLibType>;
