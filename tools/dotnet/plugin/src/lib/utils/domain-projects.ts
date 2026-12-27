import {
  doesProjectBelongToDomain,
  getOwningApp,
  hasProjectTarget,
  isBackendProject,
  isFrontendProject,
  isProjectOfType,
  projectDirFromOpts
} from '@cybertecpty/nx-utils';
import type { ProjectConfiguration, Tree } from '@nx/devkit';
import { getProjects } from '@nx/devkit';

export interface DomainOwner {
  /** The domain path, such as `billing/checkout`. */
  domain: string;
  /** The app that owns the domain's libs (ADR 0023), if one does. */
  app?: string;
}

/**
 * The names of the domain's backend `type:api` libs that are shared or owned by `app`.
 */
export function findDomainApiLibs(tree: Tree, { domain, app }: DomainOwner): string[] {
  return [...getProjects(tree)]
    .filter(([, project]) => {
      const owner = getOwningApp(project);

      return (
        isProjectOfType(project, 'api') &&
        isBackendProject(project) &&
        doesProjectBelongToDomain(project, domain) &&
        (!owner || owner === app)
      );
    })
    .map(([name]) => name)
    .sort();
}

/**
 * The domain's generated types lib: a frontend `type:types` lib of the same owner that has a
 * `typesgen` target or sits where the `types-lib` generator writes. A hand-written types lib
 * elsewhere does not count.
 */
export function findTypesLib(
  tree: Tree,
  { domain, app }: DomainOwner
): (ProjectConfiguration & { name: string }) | undefined {
  const root = projectDirFromOpts({ app, domain, platform: 'frontend', type: 'types' });

  for (const [name, project] of getProjects(tree)) {
    if (
      isProjectOfType(project, 'types') &&
      isFrontendProject(project) &&
      doesProjectBelongToDomain(project, domain) &&
      getOwningApp(project) === app &&
      (hasProjectTarget(project, 'typesgen') || project.root === root)
    ) {
      return { ...project, name };
    }
  }

  return undefined;
}
