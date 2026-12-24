import {
  ANY_APP,
  domainPathToName,
  hasProjectTag,
  isProjectOfType,
  projectDirFromOpts,
  projectTagValues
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
 * The names of the backend app projects that can host a domain's endpoints: every one, or only
 * the given app's.
 */
export function findBackendHosts(tree: Tree, app?: string): string[] {
  return [...getProjects(tree)]
    .filter(
      ([, project]) =>
        isProjectOfType(project, 'app') &&
        hasProjectTag(project.tags ?? [], 'platform:backend') &&
        (!app || hasProjectTag(project.tags ?? [], `app:${app}`))
    )
    .map(([name]) => name)
    .sort();
}

/**
 * The names of the domain's backend `type:api` libs that are shared or owned by `app`.
 */
export function findDomainApiLibs(tree: Tree, { domain, app }: DomainOwner): string[] {
  return [...getProjects(tree)]
    .filter(([, project]) => {
      const owner = owningApp(project.tags ?? []);

      return (
        isProjectOfType(project, 'api') &&
        hasProjectTag(project.tags ?? [], 'platform:backend') &&
        hasProjectTag(project.tags ?? [], `domain:${domainPathToName(domain)}`) &&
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
    const tags = project.tags ?? [];

    if (
      isProjectOfType(project, 'types') &&
      hasProjectTag(tags, 'platform:frontend') &&
      hasProjectTag(tags, `domain:${domainPathToName(domain)}`) &&
      owningApp(tags) === app &&
      (project.targets?.['typesgen'] || project.root === root)
    ) {
      return { ...project, name };
    }
  }

  return undefined;
}

/** The app that owns a lib, if one does: `app:any` marks a lib every app may use. */
function owningApp(tags: string[]): string | undefined {
  const app = projectTagValues(tags, 'app')[0];

  return app === ANY_APP ? undefined : app;
}
