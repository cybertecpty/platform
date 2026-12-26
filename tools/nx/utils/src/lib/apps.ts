import type { NxProjectOptions } from '@cybertecpty/nx-types';
import { getProjects, joinPathFragments, type ProjectConfiguration, type Tree } from '@nx/devkit';
import { assertValidPathSegment } from './path-segments';
import { normalizeDomainPath } from './project-domains';
import { getProjectPlatforms } from './project-platforms';
import { projectTagValues, type ProjectConfigTagsProp } from './project-tags';
import { isProjectOfType } from './project-types';

/**
 * The `app:` value of a product-domain lib under `libs/`, which any app may use (ADR 0004,
 * 2026-12-23 amendment). No app can be named it.
 */
export const ANY_APP = 'any';

/**
 * Throws unless the app folder named by `options.app` (the app that owns a lib, ADR 0023) holds a
 * `type:app` project on a platform the lib can serve: the lib's own, or the lib is `platform:shared`.
 * `app` is the folder `apps/<app>`, not a project name, so an app with an Angular `core` and a .NET
 * `api` project accepts libs of either platform. A no-op without `options.app`.
 *
 * Checks the options first (`assertValidAppOption`), then the workspace.
 */
export function assertAppCanOwnLib(tree: Tree, options: NxProjectOptions): void {
  const { app, platform } = options;

  if (!app) {
    return;
  }

  assertValidAppOption(options);

  const appRoot = joinPathFragments('apps', app);
  const appPlatforms = getAppProjects(tree, appRoot).flatMap(getProjectPlatforms);

  if (appPlatforms.length === 0) {
    throw new Error(
      `\`app\` "${app}" is not a project in this workspace. It names a folder under \`apps/\` that holds a \`type:app\` project.`
    );
  }

  if (platform !== 'shared' && !appPlatforms.includes(platform)) {
    throw new Error(
      `A \`platform:${platform}\` lib cannot belong to \`${app}\`, a \`platform:${[...new Set(appPlatforms)].join('`/`platform:')}\` app.`
    );
  }
}

/**
 * Throws unless `options.app` (ADR 0023) is absent or valid: a well-formed path segment on an
 * app project that names no domain, or on a library of a product domain. Rejects a
 * `platform:tools` project, an app project with a `domain`, and a library of the `shared` domain
 * (which a library gets when it names none). The reserved `ANY_APP` is rejected too.
 *
 * Checks the options only. That the app exists, and that the platforms agree, needs the
 * workspace: see `assertAppCanOwnLib`.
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
 * The `type:app` projects at or under an app's folder. Libs the app owns are left out.
 *
 * @param appRoot - The app's folder, such as `apps/gamers-source`.
 */
export function getAppProjects(tree: Tree, appRoot: string): ProjectConfiguration[] {
  return [...getProjects(tree).values()].filter(
    project =>
      (project.root === appRoot || project.root.startsWith(`${appRoot}/`)) &&
      isProjectOfType(project, 'app')
  );
}

/** The app that owns a lib, if one does: `app:any` marks a lib every app may use. */
export function getOwningApp(
  projectOrTags: ProjectConfigTagsProp | readonly string[]
): string | undefined {
  const app = projectTagValues(projectOrTags, 'app')[0];

  return app === ANY_APP ? undefined : app;
}
