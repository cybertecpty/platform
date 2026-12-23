import type {
  NormalizedNxProjectOptions,
  NxProjectOptions,
  NxProjectPlatform,
  NxProjectType
} from '@cybertecpty/nx-types';
import { joinPathFragments, logger } from '@nx/devkit';
import { formatProjectTags, projectTagsFromOptions } from './project-tags';

export interface ForceTestingLibNotBuildableOptions<V extends boolean | string | undefined> {
  /** The project name, used in the warning. */
  name: string;
  /** The generator option `value` came from, used in the warning. */
  option: 'buildable' | 'bundler' | 'publishable';
  type: NxProjectType;
  /** The requested js `bundler`, or the Angular `buildable` / `publishable` flag. */
  value: V;
}

/**
 * Maps every `NxProjectPlatform` member to `true`. Its only purpose is to be the
 * source `NX_PROJECT_PLATFORMS` is derived from — TypeScript requires this object
 * literal to have exactly the members of `NxProjectPlatform`, so adding, removing,
 * or renaming a platform without updating this map is a compile error instead of
 * a silent runtime gap.
 */
const NX_PROJECT_PLATFORM_MAP: Record<NxProjectPlatform, true> = {
  backend: true,
  frontend: true,
  shared: true,
  tools: true
};

/**
 * Array of recognized Nx project platforms, derived from `NX_PROJECT_PLATFORM_MAP` so
 * it can never drift from the `NxProjectPlatform` union it mirrors.
 */
export const NX_PROJECT_PLATFORMS: readonly NxProjectPlatform[] = Object.keys(
  NX_PROJECT_PLATFORM_MAP
) as NxProjectPlatform[];

/**
 * Maps every `NxProjectType` member to `true`. Its only purpose is to be the
 * source `NX_PROJECT_TYPES` is derived from — TypeScript requires this object
 * literal to have exactly the members of `NxProjectType`, so adding, removing,
 * or renaming a type without updating this map is a compile error instead of
 * a silent runtime gap.
 */
const NX_PROJECT_TYPE_MAP: Record<NxProjectType, true> = {
  api: true,
  app: true,
  core: true,
  'data-access': true,
  feature: true,
  infra: true,
  plugin: true,
  services: true,
  testing: true,
  types: true,
  ui: true,
  utils: true
};

/**
 * Array of recognized Nx project types, derived from `NX_PROJECT_TYPE_MAP` so
 * it can never drift from the `NxProjectType` union it mirrors.
 */
export const NX_PROJECT_TYPES: readonly NxProjectType[] = Object.keys(
  NX_PROJECT_TYPE_MAP
) as NxProjectType[];

/**
 * A single well-formed path segment: lowercase alphanumeric words joined by single
 * hyphens. The `pattern` of every `schema.json` option that mirrors
 * `assertValidPathSegment` must stay equivalent to this.
 */
export const PATH_SEGMENT_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * The `app:` value of a product-domain lib under `libs/`, which any app may use (ADR 0004,
 * 2026-12-23 amendment). No app can be named it.
 */
export const ANY_APP = 'any';

/**
 * Throws unless `options.app` (ADR 0023) is absent or valid: a well-formed path segment on an
 * app project that names no domain, or on a library of a product domain. Rejects a
 * `platform:tools` project, an app project with a `domain`, and a library of the `shared` domain
 * (which a library gets when it names none). The reserved `ANY_APP` is rejected too.
 *
 * Checks the options only. That the app exists, and that the platforms agree, needs the
 * workspace: see `assertOwningApp`.
 */
export function assertValidAppOption(options: NxProjectOptions): void {
  const { app, platform, type } = options;

  if (!app) {
    return;
  }

  assertValidPathSegment(app, 'app');

  if (app === ANY_APP) {
    throw new Error(
      `\`app\` cannot be \`${ANY_APP}\`, which is reserved for product-domain libs under \`libs\`.`
    );
  }

  if (platform === 'tools') {
    throw new Error('`app` cannot be set for a `platform:tools` project.');
  }

  if (type === 'app' && normalizeDomainPath(options)) {
    throw new Error('An app project tagged `app:` takes no `--domain`.');
  }

  if (normalizeDomainPath(options) === 'shared') {
    throw new Error(
      '`app` cannot be set for the `shared` domain, which belongs to no one app. Pass a product `--domain`.'
    );
  }
}

/**
 * Throws unless `value` is a single well-formed path segment: lowercase
 * alphanumeric words joined by single hyphens. Rejects empty strings,
 * leading/trailing/doubled hyphens, slashes, and uppercase — the class of
 * malformed input a leading/trailing/doubled `/` in `domain` or `group`, or a
 * multi-segment generator `directory` would otherwise pass through silently.
 */
export function assertValidPathSegment(value: string, optionName: string): void {
  if (!PATH_SEGMENT_PATTERN.test(value)) {
    throw new Error(
      `\`${optionName}\` segment "${value}" must be lowercase alphanumeric words joined by single hyphens.`
    );
  }
}

/**
 * Determines the top-level directory a project's source lives under: `apps`
 * for `type: 'app'` (ADR 0010), `apps/<app>` for a lib owned by an app (ADR 0023),
 * `tools` for `platform: 'tools'` projects, and `libs` for everything else (ADR 0009).
 */
export function determineTopLevelProjectDir(options: NxProjectOptions): string {
  if (options.type === 'app') {
    return 'apps';
  }

  if (options.app) {
    return joinPathFragments('apps', options.app);
  }

  if (options.platform === 'tools') {
    return 'tools';
  }

  return 'libs';
}

/**
 * Converts a domain path to a name by validating each `/`-separated
 * segment and joining them with hyphens. Also the form a `domain` tag takes
 * for a subdomain-bearing project (ADR 0009: `domain:<domain>-<subdomain>`).
 */
export function domainPathToName(path: string): string {
  return splitDomainPath(path).join('-');
}

/**
 * Enforces that a `testing` library is never buildable: a production library that imports
 * one would otherwise pull it in as a buildable dependency. Returns `value` unchanged for any
 * other type, or when it already asks for a non-buildable library. Otherwise returns the
 * downgraded value (`'none'` for a `bundler`, `false` for a flag) and logs a warning.
 */
export function forceTestingLibNotBuildable<V extends boolean | string | undefined>({
  name,
  option,
  type,
  value
}: ForceTestingLibNotBuildableOptions<V>): V {
  const isBuildable = typeof value === 'string' ? value !== 'none' : value === true;

  if (type !== 'testing' || !isBuildable) {
    return value;
  }

  const downgraded = typeof value === 'string' ? 'none' : false;
  logger.warn(
    `The "testing" library type cannot be buildable. Setting ${option} to ${JSON.stringify(downgraded)} for project "${name}".`
  );

  return downgraded as V;
}

/**
 * Normalizes the domain path for a project based on its options.
 * - If the project is a tool, it should not have a domain.
 * - If the project has a domain, return it.
 * - If the project is not a tool and a domain isn't defined,
 *   default to 'shared' for non-app projects.
 * - If the project is an app and a domain isn't defined, return undefined.
 * @param options The project options to normalize the domain path for.
 * @returns The normalized domain path or undefined if not applicable.
 */
export function normalizeDomainPath(options: NxProjectOptions): string | undefined {
  const { domain: optionsDomain, platform, type } = options;

  // If the project is a tool, it should not have a domain.
  if (platform === 'tools') {
    return undefined;
  }

  // If the project has a domain, return it.
  if (optionsDomain) {
    return optionsDomain;
  }

  // If the project is not a tool and a domain isn't defined,
  // default to 'shared' for non-app projects.
  if (type !== 'app') {
    return 'shared';
  }

  // If the project is an app and a domain isn't defined, return undefined.
  return undefined;
}

/**
 * Normalizes raw project options into the form the generators consume: derives
 * `name`, `directory`, and the `tags` string. Options specific to one framework's
 * generator (a `bundler`, `buildable`) are left to that generator.
 */
export function normalizeProjectOptions<T extends NxProjectOptions>(
  options: T
): T & NormalizedNxProjectOptions {
  const name = projectNameFromOpts(options);

  return {
    ...options,
    directory: projectDirFromOpts(options),
    name,
    tags: formatProjectTags(projectTagsFromOptions(options))
  };
}

/**
 * Derives the directory a project's source lives in from `domain`/`group`/
 * `type` per ADR 0009 (`libs/<domain>[/<subdomain>...]/[<group>/]<type>` or
 * `tools/[<group>/]<type>`), or `apps/<name>` for app projects per ADR 0010.
 *
 * Mirrors `projectNameFromOpts` for malformed `domain`/`group` input — both
 * reject it the same way. Placement and naming otherwise agree, with one
 * deliberate exception: a `shared`-domain project still lives under
 * `libs/shared/...` here even though `projectNameFromOpts` drops `shared`
 * from its *name* (ADR 0009 amendments, 2026-09-19 and 2026-11-05).
 *
 * A lib owned by an app (`app`, ADR 0023) gets `apps/<app>/<domain>/...` instead
 * of `libs/<domain>/...`; the rest of the path is unchanged.
 */
export function projectDirFromOpts(opts: NxProjectOptions): string {
  const { domain, group, name, type } = opts;

  assertValidAppOption(opts);

  const topLevelDir = determineTopLevelProjectDir(opts);

  if (type === 'app') {
    if (!name) {
      throw new Error('`name` must be provided to derive a project directory for app projects.');
    }

    return joinPathFragments(topLevelDir, name);
  }

  if (!domain && !group && !name) {
    throw new Error(
      'At least one of `domain`, `group`, or `name` must be provided to derive a project directory.'
    );
  }

  let dir = topLevelDir;

  if (domain) {
    dir = joinPathFragments(dir, ...splitDomainPath(domain));
  }

  if (group) {
    dir = joinPathFragments(dir, ...splitGroupPath(group));
  }

  return joinPathFragments(dir, type);
}

/**
 * Derives a project name from `domain`/`group`/`type` per ADR 0009's naming
 * formula (`<domain>[-<subdomain>...][-<group>]-<type>`), or returns `name`
 * verbatim when supplied as an override.
 *
 * `app` projects are a special case: their name consists exclusively of
 * `name`, so `domain`/`group` are ignored for naming purposes and `name` is
 * required.
 *
 * The literal `shared` domain is a second special case (ADR 0009 amendments,
 * 2026-09-19 and 2026-11-05): `shared` is always dropped from the *name* (only
 * the name — `projectDirFromOpts` still places it under `libs/shared/...`),
 * with or without a `group` (`fs-utils`, not `shared-fs-utils`; `utils`, not
 * `shared-utils`).
 */
export function projectNameFromOpts(opts: NxProjectOptions): string {
  const { domain, group, name: customName, type } = opts;

  if (type === 'app') {
    if (!customName) {
      throw new Error('`name` must be provided to derive a project name for app projects.');
    }

    return customName;
  }

  if (!domain && !group && !customName) {
    throw new Error(
      'At least one of `domain`, `group`, or `name` must be provided to derive a project name.'
    );
  }

  if (customName) {
    return customName;
  }

  let name = '';

  if (domain && domain !== 'shared') {
    name = domainPathToName(domain);
  }

  if (group) {
    const groupName = splitGroupPath(group).join('-');
    name = name ? `${name}-${groupName}` : groupName;
  }

  return name ? `${name}-${type}` : type;
}

/**
 * Splits a domain path into its `/`-separated segments, validating each one.
 */
export function splitDomainPath(path: string): string[] {
  return splitValidatedPath(path, 'domain');
}

/**
 * Splits a group path into its `/`-separated segments, validating each one.
 * A group may nest (`angular/logging`); the segments become directories and,
 * joined with hyphens, part of the project name (ADR 0009).
 */
export function splitGroupPath(path: string): string[] {
  return splitValidatedPath(path, 'group');
}

/**
 * Removes the project type suffix from the provided project name.
 */
export function stripProjectTypeFromName(projectName: string): string {
  const suffixPattern = new RegExp(`-(${NX_PROJECT_TYPES.join('|')})$`, 'g');

  return projectName.replace(suffixPattern, '');
}

function splitValidatedPath(path: string, optionName: 'domain' | 'group'): string[] {
  const segments = path.split('/');

  for (const segment of segments) {
    assertValidPathSegment(segment, optionName);
  }

  return segments;
}
