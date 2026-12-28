import { jsLibGenerator } from '@cybertecpty/js-plugin';
import {
  assertAppCanOwnLib,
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
  readProjectConfiguration
} from '@nx/devkit';
import { chooseHost } from '../../utils/choose-host';
import { addProjectReference, findProjectCsproj } from '../../utils/csproj';
import { findDomainApiLibs, findTypesLib } from '../../utils/domain-projects';
import { hostProgramSteps } from '../../utils/host-program-steps';
import { dtoTypesGenerator } from '../dto-types/generator';
import type { TypesLibGeneratorOptions } from './schema';

/**
 * Scaffolds a domain's generated types lib (ADR 0017): a shared `type:types` lib with a
 * `dto-types` target that reads the host app's OpenAPI document, implicit dependencies on the
 * domain's api libs, and an entry point exporting the generated types. The settings every
 * `dto-types` target shares are in `targetDefaults` in `nx.json`.
 *
 * With no host to name, it writes nothing and prints the command to run once there is one.
 * Otherwise the returned callback references the api libs from the host and prints what is left
 * to do in the host's `Program.cs`.
 *
 * @throws when the domain already has a types lib or no `api` lib, another project has the types
 * lib's name, `host` is not a backend app, or `app` is not an app in this workspace.
 */
export async function typesLibGenerator(
  tree: Tree,
  options: TypesLibGeneratorOptions
): Promise<GeneratorCallback> {
  const { app, domain } = options;
  const projectOptions = { app, domain, platform: 'shared', type: 'types' } as const;
  const domainName = domainPathToName(domain);

  assertAppCanOwnLib(tree, projectOptions);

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
  const hostCsproj = findProjectCsproj(tree, hostRoot);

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

  await dtoTypesGenerator(tree, { project: name, host, skipFormat: true });

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  const references = apiLibs.map(lib =>
    findProjectCsproj(tree, readProjectConfiguration(tree, lib).root)
  );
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
