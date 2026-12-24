import type { NxProjectOptions } from '@cybertecpty/nx-types';
import type { Tree } from '@nx/devkit';
import { getProjects, joinPathFragments } from '@nx/devkit';
import { assertValidAppOption } from './project-options';
import { projectTagValues } from './project-tags';
import { isProjectOfType } from './project-types';

/**
 * Throws unless the app folder named by `options.app` (the app that owns a lib, ADR 0023) holds a
 * `type:app` project on a platform the lib can serve: the lib's own, or the lib is `platform:shared`.
 * `app` is the folder `apps/<app>`, not a project name, so an app with an Angular `core` and a .NET
 * `api` project accepts libs of either platform. A no-op without `options.app`.
 *
 * Checks the options first (`assertValidAppOption`), then the workspace.
 */
export function assertOwningApp(tree: Tree, options: NxProjectOptions): void {
  const { app, platform } = options;

  if (!app) {
    return;
  }

  assertValidAppOption(options);

  const appRoot = joinPathFragments('apps', app);
  const appPlatforms = [...getProjects(tree).values()]
    .filter(
      project =>
        (project.root === appRoot || project.root.startsWith(`${appRoot}/`)) &&
        isProjectOfType(project, 'app')
    )
    .flatMap(project => projectTagValues(project.tags ?? [], 'platform'));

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
