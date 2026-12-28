import type { NxProjectOptions } from '@cybertecpty/nx-types';
import {
  addProjectImplicitDependencies,
  assertAppCanOwnLib,
  domainPathToName,
  projectDirFromOpts,
  projectNameFromOpts,
  projectTagsFromOptions
} from '@cybertecpty/nx-utils';
import type { GeneratorCallback, ProjectConfiguration, Tree } from '@nx/devkit';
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
import { chooseHost } from '../../utils/choose-host';
import { addProjectReference, findProjectCsproj } from '../../utils/csproj';
import { findDomainApiLibs, findTypesLib } from '../../utils/domain-projects';
import { hostProgramSteps } from '../../utils/host-program-steps';
import { addToSolution } from '../../utils/solution';
import { typesLibGenerator } from '../types-lib/generator';
import type { DotnetLibGeneratorOptions } from './schema';

/**
 * Scaffolds a backend .NET class library that follows ADRs 0004, 0009 and 0017: the
 * directory and kebab-case Nx name come from the shared `nx-utils` helpers, the `.csproj` and its
 * assembly name and root namespace are the PascalCase form of that name, and a `project.json` beside
 * it carries the explicit `name` and the `platform:`, `type:` and `domain:` tags.
 *
 * The project is added to the root solution by the .NET CLI once the files are written.
 *
 * An `api` library also gets an endpoints class naming its domain's OpenAPI document, a
 * reference from its host app when one is known, and the domain's types lib: a new one from
 * `types-lib` when there is none, or else the new library is added to the existing one.
 *
 * @throws when `domain` is malformed, `app` does
 * not name a backend app of the workspace, or the project already exists (`addProjectConfiguration` refuses a second project at the same root).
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

  if (isApi) {
    generateFiles(tree, joinPathFragments(__dirname, 'files', 'api'), projectRoot, {
      assemblyName,
      className: `${assemblyName.replace(/Api$/, '')}Endpoints`,
      domainName: domainPathToName(options.domain),
      tmpl: ''
    });
  }

  const contractTasks = isApi ? await addToContract(tree, options, name) : [];

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  const solutionTask = () => addToSolution(projectRoot, assemblyName);

  return runTasksInSerial(solutionTask, ...contractTasks);
}

/**
 * Brings a new `api` lib into its domain: references it from the host, whether or not there are
 * types to generate, and creates the domain's types lib or connects the lib to the existing one.
 * Returns what is left to run once the files are written.
 */
async function addToContract(
  tree: Tree,
  options: DotnetLibGeneratorOptions,
  apiLib: string
): Promise<GeneratorCallback[]> {
  const { app, domain } = options;
  const typesLib = findTypesLib(tree, { app, domain });
  const typesHost = typesLib && findDtoTypesHost(typesLib);
  const host = typesHost ?? (await chooseHost(tree, { app, host: options.host }));

  const typesTask = typesLib
    ? connectToTypesLib(tree, options, typesLib.name, apiLib, typesHost)
    : await createTypesLib(tree, options, host);

  return host ? [referenceFromHost(tree, host, apiLib), typesTask] : [typesTask];
}

/**
 * Adds a domain's further `api` lib to the types lib's implicit dependencies and prints what is
 * left to do in the host. A types lib with no `dto-types` target names no host.
 */
function connectToTypesLib(
  tree: Tree,
  { app, domain, host: chosenHost }: DotnetLibGeneratorOptions,
  typesLib: string,
  apiLib: string,
  typesHost: string | undefined
): GeneratorCallback {
  let config = readProjectConfiguration(tree, typesLib);

  config = addProjectImplicitDependencies(config, apiLib);
  updateProjectConfiguration(tree, typesLib, config);

  if (!typesHost) {
    const libs = findDomainApiLibs(tree, { app, domain }).join(', ');

    return () => {
      logger.info(
        `${typesLib} has no \`dto-types\` target. In its host app, reference ${libs}, register the \`${domainPathToName(domain)}\` OpenAPI document and map the endpoints.`
      );
    };
  }

  const steps = hostProgramSteps(tree, {
    host: typesHost,
    apiLibs: [apiLib],
    registerDocument: false
  });

  return () => {
    if (chosenHost && chosenHost !== typesHost) {
      logger.info(`\`--host=${chosenHost}\` was ignored: ${typesLib} is typed from ${typesHost}.`);
    }

    logger.info(steps);
  };
}

/**
 * Runs `types-lib` for a domain that has no types lib. Without a host, or when another project
 * has the lib's name, it only says why none was created.
 */
async function createTypesLib(
  tree: Tree,
  { app, domain, skipFormat }: DotnetLibGeneratorOptions,
  host: string | undefined
): Promise<GeneratorCallback> {
  const name = projectNameFromOpts({ domain, platform: 'shared', type: 'types' });

  if (getProjects(tree).has(name)) {
    return () => {
      logger.info(`No types lib was created: a project named ${name} already exists.`);
    };
  }

  if (!host) {
    const appOption = app ? ` --app=${app}` : '';

    return () => {
      logger.info(
        `No host app was chosen, so no types lib was created for \`${domainPathToName(domain)}\`. Once one serves it, reference the domain's \`api\` libs from it and run:\n  nx g @cybertecpty/dotnet-plugin:types-lib --domain=${domain}${appOption} --host={project}`
      );
    };
  }

  return typesLibGenerator(tree, { app, domain, host, skipFormat });
}

/** The app a types lib's `dto-types` target builds, if it has one. */
function findDtoTypesHost(typesLib: ProjectConfiguration): string | undefined {
  const build = typesLib.targets?.['dto-types']?.dependsOn?.find(
    dependency => typeof dependency === 'string' && dependency.endsWith(':build')
  );

  return typeof build === 'string' ? build.slice(0, -':build'.length) : undefined;
}

/** Adds the `api` lib to the host's `.csproj`, once the files are written. */
function referenceFromHost(tree: Tree, host: string, apiLib: string): GeneratorCallback {
  const hostCsproj = findProjectCsproj(tree, readProjectConfiguration(tree, host).root);
  const csproj = findProjectCsproj(tree, readProjectConfiguration(tree, apiLib).root);

  return () => addProjectReference(hostCsproj, csproj);
}

export default dotnetLibGenerator;
