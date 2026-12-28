import {
  doesProjectBelongToApp,
  isBackendProject,
  isInteractive,
  isProjectOfType
} from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { getProjects } from '@nx/devkit';
import { prompt } from 'enquirer';

/** The prompt choice for a domain that no backend app serves yet. */
export const NO_HOST = 'none yet';

/**
 * The host app project for a domain's endpoints: `host` when given, the app's only backend
 * project, or the answer to a prompt. Returns `undefined` when there is none to choose, the
 * user picks none, or the run cannot prompt.
 *
 * @throws when `host` is not a backend app project (of `app`, if given).
 */
export async function chooseHost(
  tree: Tree,
  { app, host }: { app?: string; host?: string }
): Promise<string | undefined> {
  const hosts = findBackendHosts(tree, app);

  if (host) {
    assertValidHost(hosts, host, app);

    return host;
  }

  if (app && hosts.length === 1) {
    return hosts[0];
  }

  if (hosts.length === 0 || !isInteractive()) {
    return undefined;
  }

  const answer = await promptForHost(hosts);

  return answer.host === NO_HOST ? undefined : answer.host;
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
        isBackendProject(project) &&
        (!app || doesProjectBelongToApp(project, app))
    )
    .map(([name]) => name)
    .sort();
}

/**
 * Asserts that `host` is a backend app project (of `app`, if given). Throws when not.
 *
 * @throws when `host` is not a backend app project (of `app`, if given).
 */
function assertValidHost(hosts: string[], host: string, app: string | undefined): void {
  if (!hosts.includes(host)) {
    throw new Error(
      `\`host\` "${host}" is not a backend \`type:app\` project${app ? ` of \`${app}\`` : ''}.`
    );
  }
}

async function promptForHost(hosts: string[]): Promise<{ host: string }> {
  return prompt<{ host: string }>({
    type: 'select',
    name: 'host',
    message: "Which app hosts this domain's endpoints?",
    choices: [...hosts, NO_HOST]
  });
}
