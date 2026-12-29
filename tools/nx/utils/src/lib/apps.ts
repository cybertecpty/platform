import type { NxProjectOptions } from '@cybertecpty/nx-types';
import { getProjects, joinPathFragments, type ProjectConfiguration, type Tree } from '@nx/devkit';
import { assertValidPathSegment } from './path-segments';
import { normalizeDomainPath } from './project-domains';
import { assertProjectIsOfPlatform, getProjectPlatforms } from './project-platforms';
import {
  hasProjectTag,
  projectTag,
  projectTagValues,
  type ProjectConfigTagsProp
} from './project-tags';
import { assertProjectIsOfType, isProjectOfType } from './project-types';

/**
 * The `app:` value of a product-domain lib under `libs/`, which any app may use (ADR 0004,
 * 2026-12-23 amendment). No app can be named it.
 */
export const ANY_APP = 'any';

export const APP_TAG_KEY = 'app';

export function appRoot(app: string): string {
  return joinPathFragments('apps', app);
}

export function appTag(app: string): string {
  return projectTag(APP_TAG_KEY, app);
}

/**
 * Throws unless the app folder named by `options.app` (the app that owns a lib, ADR 0023) holds a
 * `type:app` project on a platform the lib can serve: the lib's own platform, or the lib is `platform:shared`.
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

  const appPlatforms = getAppProjects(tree, app).flatMap(getProjectPlatforms);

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

export function assertProjectIsBackendApp(project: ProjectConfiguration): void {
  assertProjectIsOfType(project, ['app']);
  assertProjectIsOfPlatform(project, 'backend');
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
 * Determines whether a project belongs to one particular app.
 * Returns false if the project belongs either to another app,
 * to no app, or to any app.
 */
export function doesProjectBelongToApp(project: ProjectConfiguration, app: string): boolean {
  return hasProjectTag(project, appTag(app));
}

/**
 * The `type:app` projects in the workspace: every one, or only those at or under `apps/<app>`.
 */
export function getAppProjects(tree: Tree, app?: string): ProjectConfiguration[] {
  const appProjects = [...getProjects(tree).values()].filter(project =>
    isProjectOfType(project, 'app')
  );

  if (!app) {
    return appProjects;
  }

  const root = appRoot(app);

  return appProjects.filter(
    project => project.root === root || project.root.startsWith(`${root}/`)
  );
}

/** The app that owns a project, if one does. Returns undefined if a project
 * isn't owned by an app or can be owned by any app.
 */
export function getOwningApp(
  projectOrTags: ProjectConfigTagsProp | readonly string[]
): string | undefined {
  const app = projectTagValues(projectOrTags, APP_TAG_KEY)[0];

  return app === ANY_APP ? undefined : app;
}
