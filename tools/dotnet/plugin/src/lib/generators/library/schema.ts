import type { BackendLibType, NxProjectOptions } from '@cybertecpty/nx-types';
import type { Except } from 'type-fest';

/**
 * Inputs to the `dotnet-lib` generator. `platform` is always `backend`, and `domain` is required.
 */
export type DotnetLibGeneratorOptions = Except<
  NxProjectOptions<'backend', DotnetLibType>,
  'app' | 'name' | 'platform' | 'tags'
> & {
  domain: string;
  skipFormat?: boolean;
};

/**
 * The `type:` values this generator may scaffold: the backend library types of ADR 0004.
 */
export type DotnetLibType = Exclude<BackendLibType, 'testing' | 'types'>;
