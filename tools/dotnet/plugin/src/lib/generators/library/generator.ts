import type { NxProjectOptions } from '@cybertecpty/nx-types';
import {
  assertOwningApp,
  assertProjectIsOfType,
  domainPathToName,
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
  logger,
  names,
  readProjectConfiguration,
  runTasksInSerial,
  updateProjectConfiguration
} from '@nx/devkit';
import { addProjectReference } from '../../utils/add-project-reference';
import { addToSolution } from '../../utils/add-to-solution';
import { findDomainApiLibs, findTypesLib } from '../../utils/domain-projects';
import { findCsproj } from '../../utils/find-csproj';
import { hostProgramSteps } from '../../utils/host-program-steps';
import { typesLibGenerator } from '../types-lib/generator';
import type { DotnetLibGeneratorOptions, DotnetLibType } from './schema';

/** The `type:` values the `dotnet-lib` generator accepts; `schema.json` lists the same ones. */
const DOTNET_LIB_TYPES: readonly DotnetLibType[] = ['api', 'infra', 'services', 'utils'];

/**
 * Scaffolds a backend .NET class library that follows ADRs 0004, 0009 and 0017: the
 * directory and kebab-case Nx name come from the shared `nx-utils` helpers, the `.csproj` and its
 * assembly name and root namespace are the PascalCase form of that name, and a `project.json` beside
 * it carries the explicit `name` and the `platform:`, `type:` and `domain:` tags.
 *
 * The project is added to the root solution by the .NET CLI once the files are written.
 *
 * An `api` library also gets an endpoints class naming its domain's OpenAPI document, and the
 * domain's types lib: a new one from `types-lib` when there is none, or else the new library is
 * added to the existing one and referenced from its host.
 *
 * @throws when `type` is not a backend library type, `domain` is malformed, `app` does
 * not name a backend app of the workspace, or the project already exists (`addProjectConfiguration` refuses a second project at the same root).
 */
export async function dotnetLibGenerator(
  tree: Tree,
  options: DotnetLibGeneratorOptions
): Promise<GeneratorCallback> {
  assertProjectIsOfType(options.type, DOTNET_LIB_TYPES);

  const projectOptions: NxProjectOptions<'backend', DotnetLibGeneratorOptions['type']> = {
    ...options,
    platform: 'backend'
  };

  assertOwningApp(tree, projectOptions);

  const name = projectNameFromOpts(projectOptions);
  const root = projectDirFromOpts(projectOptions);
  const tags = projectTagsFromOptions(projectOptions);
  const assemblyName = names(name).className;

  addProjectConfiguration(tree, name, { name, root, tags: [...tags] });

  generateFiles(tree, joinPathFragments(__dirname, 'files'), root, {
    assemblyName,
    aspNetCore: options.type === 'api',
    tmpl: ''
  });

  const isApi = options.type === 'api';

  if (isApi) {
    generateFiles(tree, joinPathFragments(__dirname, 'files-api'), root, {
      assemblyName,
      className: `${assemblyName.replace(/Api$/, '')}Endpoints`,
      domainName: domainPathToName(options.domain),
      tmpl: ''
    });
  }

  const contractTask = isApi ? await addToContract(tree, options, name) : undefined;

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  const solutionTask = () => addToSolution(root, assemblyName);

  return contractTask ? runTasksInSerial(solutionTask, contractTask) : solutionTask;
}

/**
 * Brings a new `api` lib into its domain's generated types: creates the types lib, or connects
 * the new lib to the existing one. Returns what is left to run once the files are written.
 */
async function addToContract(
  tree: Tree,
  options: DotnetLibGeneratorOptions,
  apiLib: string
): Promise<GeneratorCallback> {
  const { app, domain, host, skipFormat } = options;
  const typesLib = findTypesLib(tree, { app, domain });

  if (typesLib) {
    return connectToTypesLib(tree, { app, domain, host }, typesLib.name, apiLib);
  }

  const typesLibName = projectNameFromOpts({ domain, platform: 'frontend', type: 'types' });

  if (getProjects(tree).has(typesLibName)) {
    return () => {
      logger.info(`No types lib was created: a project named ${typesLibName} already exists.`);
    };
  }

  if (app) {
    try {
      assertOwningApp(tree, { app, domain, platform: 'frontend', type: 'types' });
    } catch (error) {
      return () => {
        logger.info(`No types lib was created: ${(error as Error).message}`);
      };
    }
  }

  return typesLibGenerator(tree, { app, domain, host, skipFormat });
}

/**
 * Adds a domain's further `api` lib to the types lib's implicit dependencies and references it
 * from the host that lib's `typesgen` target builds. A types lib with no such target has no known
 * host, so only the host's steps are printed.
 */
function connectToTypesLib(
  tree: Tree,
  { app, domain, host: chosenHost }: Pick<DotnetLibGeneratorOptions, 'app' | 'domain' | 'host'>,
  typesLib: string,
  apiLib: string
): GeneratorCallback {
  const config = readProjectConfiguration(tree, typesLib);

  config.implicitDependencies = [...new Set([...(config.implicitDependencies ?? []), apiLib])];
  updateProjectConfiguration(tree, typesLib, config);

  const build = config.targets?.['typesgen']?.dependsOn?.find(
    dependency => typeof dependency === 'string' && dependency.endsWith(':build')
  );

  if (typeof build !== 'string') {
    const libs = findDomainApiLibs(tree, { app, domain }).join(', ');

    return () => {
      logger.info(
        `${typesLib} has no \`typesgen\` target. In its host app, reference ${libs}, register the \`${domainPathToName(domain)}\` OpenAPI document and map the endpoints.`
      );
    };
  }

  const host = build.slice(0, -':build'.length);
  const hostCsproj = findCsproj(tree, readProjectConfiguration(tree, host).root);
  const csproj = findCsproj(tree, readProjectConfiguration(tree, apiLib).root);
  const steps = hostProgramSteps(tree, { host, apiLibs: [apiLib], registerDocument: false });

  return async () => {
    await addProjectReference(hostCsproj, csproj);

    if (chosenHost && chosenHost !== host) {
      logger.info(`\`--host=${chosenHost}\` was ignored: ${typesLib} is typed from ${host}.`);
    }

    logger.info(steps);
  };
}

export default dotnetLibGenerator;
