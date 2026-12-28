import type { NxProjectOptions, NxProjectType } from '@cybertecpty/nx-types';
import { getProjects, type ProjectConfiguration, type Tree } from '@nx/devkit';
import { splitValidatedPath } from './path-segments';
import { hasProjectTag, projectTag, projectTagValues } from './project-tags';
import { isProjectOfType } from './project-types';

export const DOMAIN_TAG_KEY = 'domain';

export function doesProjectBelongToDomain(project: ProjectConfiguration, domain: string): boolean {
  return hasProjectTag(project, domainTag(domainPathToName(domain)));
}

/**
 * Converts a domain path to a name by validating each `/`-separated
 * segment and joining them with hyphens. Also the form a `domain` tag takes
 * for a subdomain-bearing project (ADR 0009: `domain:<domain>-<subdomain>`).
 */
export function domainPathToName(path: string): string {
  return splitDomainPath(path).join('-');
}

export function domainTag(domainName: string): string {
  return projectTag(DOMAIN_TAG_KEY, domainName);
}

export function findDomainProjectsOfType(
  tree: Tree,
  domain: string,
  type: NxProjectType
): ProjectConfiguration[] {
  return findProjectsBelongingToDomain(tree, domain).filter(project =>
    isProjectOfType(project, type)
  );
}

export function findProjectsBelongingToDomain(tree: Tree, domain: string): ProjectConfiguration[] {
  return [...getProjects(tree)].reduce<ProjectConfiguration[]>(
    (projects, [, project]) =>
      doesProjectBelongToDomain(project, domain) ? [...projects, project] : projects,
    []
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
