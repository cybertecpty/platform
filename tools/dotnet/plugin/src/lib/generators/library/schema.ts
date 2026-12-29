import type { BackendLibType, NxProjectOptions } from '@cybertecpty/nx-types';
import type { Except } from 'type-fest';

/**
 * Inputs to the `dotnet-lib` generator. `platform` is always `backend`, and `domain` is required. `app` places the library under the
 * app that owns it (ADR 0023).
 */
export type DotnetLibGeneratorOptions = Except<
  NxProjectOptions<'backend', DotnetLibType>,
  'name' | 'platform' | 'tags'
> & {
  domain: string;
  /** The backend app that serves the endpoints; only an `api` library reads it. */
  host?: string;
  skipFormat?: boolean;
};

/**
 * The `type:` values this generator may scaffold: the backend library types of ADR 0004.
 */
export type DotnetLibType = Exclude<BackendLibType, 'testing' | 'types'>;
