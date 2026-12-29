import {
  doesProjectBelongToApp,
  getOwningApp,
  isBackendProject,
  isInteractive,
  isProjectOfType
} from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { getProjects, joinPathFragments, names, readProjectConfiguration } from '@nx/devkit';
import { prompt } from 'enquirer';

/** The comments in a host's endpoints file that new lines are added above. */
const DOCUMENTS_MARKER = '// dotnet-lib: documents';
const ENDPOINTS_MARKER = '// dotnet-lib: endpoints';

/**
 * Registers an api lib's OpenAPI document and maps its endpoints in the host's
 * `{App}Endpoints.cs`, above its marker comments. Lines already there are not repeated.
 *
 * @throws when `host` has no `app:` tag, the file or a marker is missing, or the lib's
 * endpoints class would have the same name as the host's.
 */
export function addToHostEndpoints(
  tree: Tree,
  host: string,
  namespace: string,
  domainName: string
): void {
  const hostConfig = readProjectConfiguration(tree, host);
  const app = getOwningApp(hostConfig);

  if (!app) {
    throw new Error(`\`${host}\` has no \`app:\` tag to name its endpoints file from.`);
  }

  const appClass = `${names(app).className}Endpoints`;
  const libClass = `${namespace.replace(/Api$/, '')}Endpoints`;

  if (appClass === libClass) {
    throw new Error(`The \`api\` lib's \`${libClass}\` would clash with the host's class.`);
  }

  const path = joinPathFragments(hostConfig.root, `${appClass}.cs`);
  let source = tree.read(path, 'utf-8') ?? '';

  if (!source.includes(DOCUMENTS_MARKER) || !source.includes(ENDPOINTS_MARKER)) {
    throw new Error(`\`${host}\` needs ${path} with its \`dotnet-lib\` markers (see #417).`);
  }

  source = addLineAbove(source, DOCUMENTS_MARKER, `services.AddOpenApi("${domainName}");`);
  source = addLineAbove(source, ENDPOINTS_MARKER, `routes.Map${libClass}();`);

  const directive = `using ${namespace};`;

  tree.write(path, source.includes(directive) ? source : `${directive}\n${source}`);
}

/**
 * The host app project for a domain's endpoints: `host` when given, the only backend app
 * project (of `app`, if given), or the answer to a prompt.
 *
 * @throws when `host` is not a backend app project (of `app`, if given), there is none to
 * choose, or the run cannot prompt among several.
 */
export async function chooseHost(
  tree: Tree,
  { app, host }: { app?: string; host?: string }
): Promise<string> {
  const hosts = findBackendHosts(tree, app);

  if (host) {
    assertValidHost(hosts, host, app);

    return host;
  }

  if (hosts.length === 0) {
    throw new Error(
      `No backend \`type:app\` project${app ? ` of \`${app}\`` : ''} can host an \`api\` lib. Create one first.`
    );
  }

  if (hosts.length === 1) {
    return hosts[0];
  }

  if (!isInteractive()) {
    throw new Error(`Pass \`--host\` with one of: ${hosts.join(', ')}.`);
  }

  return (await promptForHost(hosts)).host;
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

/** Puts `line` above the marker, at the marker's indentation, unless the source has it. */
function addLineAbove(source: string, marker: string, line: string): string {
  return source.includes(line)
    ? source
    : source.replace(new RegExp(`^([ \\t]*)${marker}`, 'm'), `$1${line}\n$&`);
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
    choices: hosts
  });
}
