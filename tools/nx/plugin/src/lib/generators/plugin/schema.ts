import type { NxProjectOptions } from '@cybertecpty/nx-types';
import type { pluginGenerator } from '@nx/plugin/generators';
import type { SetRequired } from 'type-fest';

/**
 * `NxPluginGeneratorOptions` after the generator has resolved `name`,
 * `directory`, and `tags` and pinned `platform` / `type`.
 */
export type NormalizedNxPluginGeneratorOptions = NxPluginGeneratorOptions & {
  directory: string;
  name: string;
  platform: 'tools';
  tags: string;
  type: 'plugin';
};

/**
 * Inputs to the workspace `nx-plugin` generator — a thin wrapper over
 * `@nx/plugin:plugin`.
 *
 * The options are picked by name, so that one added to `NxProjectOptions` or to
 * `@nx/plugin:plugin` is not accepted until it is added here and to `schema.json`.
 * `platform` (`tools`) and `type` (`plugin`) are fixed by the generator, a `tools/` project has
 * no `app` or `domain` (ADR 0009, ADR 0023), and `directory` is derived from `group`.
 * `unitTestRunner` and `linter` are narrowed to their `schema.json` enums: the workspace is
 * Vitest-only (ADR 0018), and the deprecated `Linter` enum members are left out.
 */
export type NxPluginGeneratorOptions = SetRequired<
  Pick<NxProjectOptions, 'group' | 'name' | 'tags'>,
  'group'
> &
  Pick<
    NxPluginGeneratorSchema,
    | 'compiler'
    | 'e2eProjectDirectory'
    | 'e2eTestRunner'
    | 'enableTypedLinting'
    | 'importPath'
    | 'publishable'
    | 'skipFormat'
    | 'skipLintChecks'
    | 'skipTsConfig'
    | 'useProjectJson'
  > & {
    /** Tool for running lint checks. */
    linter?: 'eslint' | 'none';
    /** Test runner for unit tests. Vitest-only per ADR 0018. */
    unitTestRunner?: 'vitest' | 'none';
  };

/** Options accepted by `@nx/plugin`'s `pluginGenerator`, in its installed version. */
type NxPluginGeneratorSchema = Parameters<typeof pluginGenerator>[1];
