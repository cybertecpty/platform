import type { Tree } from '@nx/devkit';
import { prompt } from 'enquirer';
import { findBackendHosts } from './domain-projects';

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
    if (!hosts.includes(host)) {
      throw new Error(
        `\`host\` "${host}" is not a backend \`type:app\` project${app ? ` of \`${app}\`` : ''}.`
      );
    }

    return host;
  }

  if (app && hosts.length === 1) {
    return hosts[0];
  }

  // The same test Nx applies before it prompts for schema options.
  const interactive =
    process.env['NX_INTERACTIVE'] === 'true' &&
    process.stdout.isTTY &&
    process.env['CI'] !== 'true';

  if (hosts.length === 0 || !interactive) {
    return undefined;
  }

  const answer = await prompt<{ host: string }>({
    type: 'select',
    name: 'host',
    message: "Which app hosts this domain's endpoints?",
    choices: [...hosts, NO_HOST]
  });

  return answer.host === NO_HOST ? undefined : answer.host;
}
