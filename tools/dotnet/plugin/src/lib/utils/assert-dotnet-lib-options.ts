import { domainPathToName } from '@cybertecpty/nx-utils';
import type { DotnetLibType } from '../generators/library/schema';

/** The `type:` values the `dotnet-lib` generator accepts; `schema.json` lists the same ones. */
export const DOTNET_LIB_TYPES: readonly DotnetLibType[] = ['api', 'infra', 'services', 'utils'];

/**
 * Throws unless `type` is one the `dotnet-lib` generator scaffolds and `domain` is a well-formed
 * domain path. The exported generator is callable without `schema.json`, which only the Nx CLI
 * applies, so the options are checked here as well.
 */
export function assertDotnetLibOptions(options: {
  domain?: string;
  type: string;
}): asserts options is { domain: string; type: DotnetLibType } {
  const { domain, type } = options;

  if (!(DOTNET_LIB_TYPES as readonly string[]).includes(type)) {
    throw new Error(
      `\`type\` must be one of ${DOTNET_LIB_TYPES.join(', ')}; received "${type}". A .NET test project or app is not created by this generator.`
    );
  }

  if (!domain) {
    throw new Error('`domain` must be provided: a backend library always belongs to a domain.');
  }

  domainPathToName(domain);
}
