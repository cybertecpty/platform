import { jsLibGenerator } from '@cybertecpty/js-plugin';
import type { NxProjectOptions } from '@cybertecpty/nx-types';
import {
  assertAppCanOwnLib,
  assertGroupOnlyInSharedDomain,
  assertSubdomainHasConstraint,
  assertTagsSetNoDerivedKey,
  domainPathToName,
  getOwningApp,
  getWorkspaceScope,
  projectDirFromOpts,
  projectNameFromOpts,
  projectTagsFromOptions
} from '@cybertecpty/nx-utils';
import type { GeneratorCallback, Tree } from '@nx/devkit';
import {
  addProjectConfiguration,
  formatFiles,
  generateFiles,
  getProjects,
  joinPathFragments,
  names,
  readProjectConfiguration,
  runTasksInSerial
} from '@nx/devkit';
import type { SetRequired } from 'type-fest';
import { addToHostEndpoints, chooseHost } from '../../utils/api-host';
import { addProjectReference, findProjectCsproj } from '../../utils/csproj';
import { addToSolution } from '../../utils/solution';
import dtoTypesGenerator from '../dto-types/generator';
import type { DotnetLibGeneratorOptions } from './schema';

/**
 * Scaffolds a backend .NET class library that follows ADRs 0004, 0009 and 0017: the
 * directory and kebab-case Nx name come from the shared `nx-utils` helpers, the `.csproj` and its
 * assembly name and root namespace are the PascalCase form of that name, and a `project.json` beside
 * it carries the explicit `name` and the `platform:`, `type:` and `domain:` tags.
 *
 * The project is added to the root solution by the .NET CLI once the files are written.
 *
 * An `api` library also gets an endpoints class naming its domain's OpenAPI document. Its host app
 * references it and gains its lines in `{App}Endpoints.cs`. Outside the `shared` domain, the
 * domain's types lib is created if there is none, and `dto-types` configures it.
 *
 * @throws when `domain` is malformed or a subdomain with no boundary row, a `group` is given outside
 * the `shared` domain, `app` does not name a backend app of the workspace, or the
 * project already exists (`addProjectConfiguration` refuses a second project at the same root).
 * For an `api` library, also when no host can be chosen, the host has no endpoints file with its
 * markers, or another app owns the types lib.
 */
export async function dotnetLibGenerator(
  tree: Tree,
  options: DotnetLibGeneratorOptions
): Promise<GeneratorCallback> {
  const projectOptions: NxProjectOptions<'backend', DotnetLibGeneratorOptions['type']> = {
    ...options,
    platform: 'backend'
  };

  assertAppCanOwnLib(tree, projectOptions);
  assertGroupOnlyInSharedDomain(projectOptions);
  assertTagsSetNoDerivedKey(projectOptions);
  assertSubdomainHasConstraint(options.domain);

  const name = projectNameFromOpts(projectOptions);
  const projectRoot = projectDirFromOpts(projectOptions);
  const tags = projectTagsFromOptions(projectOptions);
  const assemblyName = names(name).className;

  addProjectConfiguration(tree, name, { name, root: projectRoot, tags: [...tags] });

  const isApi = options.type === 'api';

  generateFiles(tree, joinPathFragments(__dirname, 'files', 'common'), projectRoot, {
    assemblyName,
    aspNetCore: isApi,
    tmpl: ''
  });

  const tasks: GeneratorCallback[] = [() => addToSolution(projectRoot, assemblyName)];

  if (isApi) {
    generateFiles(tree, joinPathFragments(__dirname, 'files', 'api'), projectRoot, {
      assemblyName,
      className: `${assemblyName.replace(/Api$/, '')}Endpoints`,
      domainName: domainPathToName(options.domain),
      tmpl: ''
    });

    const host = await chooseHost(tree, { app: options.app, host: options.host });

    addToHostEndpoints(tree, host, assemblyName, domainPathToName(options.domain));

    tasks.push(
      await setupDtoTypesGeneration(tree, { ...options, host }),
      addApiProjectReference(tree, host, name)
    );
  }

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  return runTasksInSerial(...tasks);
}

function addApiProjectReference(
  tree: Tree,
  hostAppName: string,
  apiLibName: string
): GeneratorCallback {
  const hostCsproj = findProjectCsproj(tree, readProjectConfiguration(tree, hostAppName).root);
  const apiLibCsproj = findProjectCsproj(tree, readProjectConfiguration(tree, apiLibName).root);

  return () => addProjectReference(hostCsproj, apiLibCsproj);
}

async function setupDtoTypesGeneration(
  tree: Tree,
  options: SetRequired<DotnetLibGeneratorOptions, 'host'>
): Promise<GeneratorCallback> {
  const { app, domain, host } = options;
  let callback: GeneratorCallback = () => {
    /* */
  };

  // The `shared` domain's types lib is hand-written, so nothing is generated into it.
  if (domain === 'shared') {
    return callback;
  }

  const typesLibOptions = { app, domain, platform: 'shared', type: 'types' } as const;
  const typesLib = projectNameFromOpts(typesLibOptions);
  const existing = getProjects(tree).get(typesLib);

  if (existing) {
    const owner = getOwningApp(existing);

    if (owner && owner !== app) {
      throw new Error(
        `\`${typesLib}\` belongs to \`${owner}\`, so this \`api\` lib cannot use it.`
      );
    }
  } else {
    const importPath = `${getWorkspaceScope(tree)}/${typesLib}`;

    callback = await jsLibGenerator(tree, {
      ...typesLibOptions,
      importPath,
      skipFormat: true
    });

    const root = projectDirFromOpts(typesLibOptions);
    generateFiles(tree, joinPathFragments(__dirname, 'files', 'types-lib'), root, {
      domainName: domainPathToName(domain),
      host,
      importPath,
      name: typesLib,
      tmpl: ''
    });
  }

  await dtoTypesGenerator(tree, { ...options, project: typesLib });

  return callback;
}

export default dotnetLibGenerator;
