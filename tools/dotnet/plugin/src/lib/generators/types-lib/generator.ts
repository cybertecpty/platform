import { jsLibGenerator } from '@cybertecpty/js-plugin';
import {
  addProjectTarget,
  assertOwningApp,
  domainPathToName,
  getWorkspaceScope,
  projectDirFromOpts,
  projectNameFromOpts
} from '@cybertecpty/nx-utils';
import type { GeneratorCallback, Tree } from '@nx/devkit';
import {
  formatFiles,
  generateFiles,
  getProjects,
  joinPathFragments,
  logger,
  readProjectConfiguration,
  updateProjectConfiguration
} from '@nx/devkit';
import { addProjectReference } from '../../utils/add-project-reference';
import { chooseHost } from '../../utils/choose-host';
import { findDomainApiLibs, findTypesLib } from '../../utils/domain-projects';
import { findCsproj } from '../../utils/find-csproj';
import { hostProgramSteps } from '../../utils/host-program-steps';
import type { TypesLibGeneratorOptions } from './schema';

/** The shared backend lib whose error shapes every domain's document carries. */
const API_UTILS_PROJECT = 'dotnet-api-utils';

/**
 * Scaffolds a domain's generated types lib (ADR 0017): a frontend `type:types` lib with a
 * `typesgen` target that reads the host app's OpenAPI document, implicit dependencies on the
 * domain's api libs, and an entry point exporting the generated types. The settings every
 * `typesgen` target shares are in `targetDefaults` in `nx.json`.
 *
 * With no host to name, it writes nothing and prints the command to run once there is one.
 * Otherwise the returned callback references the api libs from the host and prints what is left
 * to do in the host's `Program.cs`.
 *
 * @throws when the domain already has a types lib or no `api` lib, another project has the types
 * lib's name, `host` is not a backend app, or `app` has no frontend app project.
 */
export async function typesLibGenerator(
  tree: Tree,
  options: TypesLibGeneratorOptions
): Promise<GeneratorCallback> {
  const { app, domain } = options;
  const projectOptions = { app, domain, platform: 'frontend', type: 'types' } as const;
  const domainName = domainPathToName(domain);

  assertOwningApp(tree, projectOptions);

  const existing = findTypesLib(tree, projectOptions);

  if (existing) {
    throw new Error(`The \`${domainName}\` domain already has a types lib: ${existing.name}.`);
  }

  const name = projectNameFromOpts(projectOptions);

  // Another owner's types lib, or for the `shared` domain the workspace's own `types` lib.
  if (getProjects(tree).has(name)) {
    throw new Error(`A project named ${name} already exists, so no types lib can be created.`);
  }

  const apiLibs = findDomainApiLibs(tree, { app, domain });

  if (apiLibs.length === 0) {
    throw new Error(
      `The \`${domainName}\` domain has no \`api\` lib${app ? ` that \`${app}\` can use` : ''}. Create it with \`dotnet-lib api\` first.`
    );
  }

  const host = await chooseHost(tree, options);

  if (!host) {
    const command = `nx g @cybertecpty/dotnet-plugin:types-lib --domain=${domain}${app ? ` --app=${app}` : ''} --host={project}`;

    return () => {
      logger.info(
        `No types lib was created for \`${domainName}\`: no host app was chosen. Once one serves it, run:\n  ${command}`
      );
    };
  }

  const root = projectDirFromOpts(projectOptions);
  const importPath = `${getWorkspaceScope(tree)}/${name}`;
  const hostRoot = readProjectConfiguration(tree, host).root;
  const hostCsproj = findCsproj(tree, hostRoot);
  const document = `${hostCsproj.slice(hostRoot.length + 1, -'.csproj'.length)}_${domainName}.json`;

  const installTask = await jsLibGenerator(tree, {
    ...projectOptions,
    importPath,
    skipFormat: true
  });

  // A types lib holds no code of its own, so upstream's sample source and test setup go.
  tree.delete(joinPathFragments(root, 'src/lib', `${name}.ts`));
  tree.delete(joinPathFragments(root, 'src/lib', `${name}.spec.ts`));
  tree.delete(joinPathFragments(root, 'vitest.config.mts'));

  generateFiles(tree, joinPathFragments(__dirname, 'files'), root, {
    domainName,
    host,
    importPath,
    name,
    tmpl: ''
  });

  const config = readProjectConfiguration(tree, name);

  config.implicitDependencies = [
    ...apiLibs,
    ...(getProjects(tree).has(API_UTILS_PROJECT) ? [API_UTILS_PROJECT] : [])
  ];

  addProjectTarget(config, 'typesgen', {
    dependsOn: [`${host}:build`],
    inputs: [
      '...',
      { dependentTasksOutputFiles: `**/${document}` },
      `{workspaceRoot}/${hostRoot}/**/*.cs`,
      `{workspaceRoot}/${hostRoot}/*.csproj`
    ],
    options: {
      command: `openapi-typescript ${hostRoot}/obj/${document} --output {projectRoot}/src/lib/generated/${domainName}.ts --redocly redocly.yaml`
    }
  });
  updateProjectConfiguration(tree, name, config);

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  const references = apiLibs.map(lib => findCsproj(tree, readProjectConfiguration(tree, lib).root));
  const steps = hostProgramSteps(tree, { host, apiLibs, registerDocument: true });

  return async () => {
    await installTask();

    for (const reference of references) {
      await addProjectReference(hostCsproj, reference);
    }

    logger.info(steps);
  };
}

export default typesLibGenerator;
