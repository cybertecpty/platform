import type {
  NormalizedNxProjectOptions,
  NxProjectOptions,
  NxProjectType
} from '@cybertecpty/nx-types';
import { joinPathFragments, logger } from '@nx/devkit';
import { ANY_APP, appTag, assertValidAppOption } from './apps';
import { splitGroupPath } from './path-segments';
import {
  domainPathToName,
  domainTag,
  normalizeDomainPath,
  splitDomainPath
} from './project-domains';
import { projectNameFromOpts } from './project-names';
import { platformTag } from './project-platforms';
import {
  formatProjectTags,
  parseProjectTags,
  PROJECT_TAGS_SEPARATOR,
  projectTag
} from './project-tags';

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
 *
 * @throws if `app` is not valid for these options (`assertValidAppOption`), or a library outside
 * the `shared` domain has a `group` (ADR 0009 amendment, 2026-12-29).
 */
export function projectDirFromOpts(opts: NxProjectOptions): string {
  const { domain, group, name, type } = opts;

  assertValidAppOption(opts);
  assertGroupOnlyInSharedDomain(opts);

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
 * Derives a project's tags from its generator options: the explicit `tags`, plus `platform`,
 * `type` and, when the project has one, `domain` (a subdomain path is joined with hyphens) and
 * `app` (the app that owns the lib, ADR 0023). A product-domain lib under `libs/` gets `app:any`.
 *
 * @throws if `app` is not valid for these options (`assertValidAppOption`).
 */
export function projectTagsFromOptions(options: NxProjectOptions): string[] {
  const { app, platform, tags, type } = options;
  assertValidAppOption(options);
  const domainPath = normalizeDomainPath(options);
  const isProductDomainLib =
    determineTopLevelProjectDir(options) === 'libs' && domainPath !== 'shared';
  const appTagValue = isProductDomainLib ? ANY_APP : app;

  return parseProjectTags([
    ...(tags ? tags.split(PROJECT_TAGS_SEPARATOR) : []),
    ...(appTagValue ? [appTag(appTagValue)] : []),
    platformTag(platform),
    projectTag('type', type),
    ...(domainPath ? [domainTag(domainPathToName(domainPath))] : [])
  ]);
}

/**
 * A group carries no tag, so in a product domain it would divide libs without isolating them:
 * a subdomain does that (ADR 0009 amendment, 2026-12-29). `tools` and app projects have no domain
 * to divide.
 */
function assertGroupOnlyInSharedDomain(options: NxProjectOptions): void {
  const { group, type } = options;
  const domainPath = normalizeDomainPath(options);

  if (!group || type === 'app' || !domainPath || domainPath === 'shared') {
    return;
  }

  // `shared` has no subdomains, so a `shared/x` domain folds `x` back into the group.
  const [root, ...subdomains] = splitDomainPath(domainPath);
  const suggestion =
    root === 'shared'
      ? `--domain=shared --group=${[...subdomains, group].join('/')}`
      : `--domain=${domainPath}/${group}`;

  throw new Error(
    `\`--group\` is only allowed in the \`shared\` domain. Use \`${suggestion}\` instead.`
  );
}
