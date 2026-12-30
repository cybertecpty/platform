import type { NxProjectOptions, NxProjectType } from '@cybertecpty/nx-types';
import { getProjects, type ProjectConfiguration, type Tree } from '@nx/devkit';
import { splitValidatedPath } from './path-segments';
import { hasProjectTag, projectTag, projectTagValues } from './project-tags';
import { isProjectOfType } from './project-types';

export const DOMAIN_TAG_KEY = 'domain';

/**
 * `shared` is divided with groups, not subdomains: the `domain:shared` row would not cover a
 * subdomain's libraries, and no other domain could import them.
 *
 * @throws when `domain` is a subdomain of `shared`.
 */
export function assertSharedHasNoSubdomains(domain: string): void {
  const [root, ...subdomains] = splitDomainPath(domain);

  if (root === 'shared' && subdomains.length > 0) {
    throw new Error(
      `The \`shared\` domain has no subdomains. Use \`--domain=shared --group=${subdomains.join('/')}\` instead.`
    );
  }
}

export function doesProjectBelongToDomain(project: ProjectConfiguration, domain: string): boolean {
  return hasProjectTag(project, domainTag(domain));
}

/**
 * Converts a domain path to a name by validating each `/`-separated
 * segment and joining them with hyphens.
 */
export function domainPathToName(path: string): string {
  return splitDomainPath(path).join('-');
}

/**
 * The tag of a domain path, validating each segment. A subdomain keeps its `/` (ADR 0009).
 */
export function domainTag(domainPath: string): string {
  return projectTag(DOMAIN_TAG_KEY, splitDomainPath(domainPath).join('/'));
}

export function findDomainProjectsOfType(
  tree: Tree,
  domain: string,
  type: NxProjectType
): Map<string, ProjectConfiguration> {
  return new Map(
    [...findProjectsBelongingToDomain(tree, domain)].filter(([, project]) =>
      isProjectOfType(project, type)
    )
  );
}

export function findProjectsBelongingToDomain(
  tree: Tree,
  domain: string
): Map<string, ProjectConfiguration> {
  return new Map(
    [...getProjects(tree)].filter(([, project]) => doesProjectBelongToDomain(project, domain))
  );
}

export function getProjectDomain(project: ProjectConfiguration): string | undefined;
export function getProjectDomain(
  project: ProjectConfiguration,
  options: { assert: boolean }
): string;
export function getProjectDomain(
  project: ProjectConfiguration,
  options?: { assert: boolean }
): string | undefined {
  const domain = projectTagValues(project, 'domain')[0];

  if (!domain && options?.assert) {
    throw new Error(
      `Expected project "${project.name}" to be assigned to a domain, but found none.`
    );
  }

  return domain;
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
 * Splits a domain path into its `/`-separated segments, validating each one.
 */
export function splitDomainPath(path: string): string[] {
  return splitValidatedPath(path, 'domain');
}
