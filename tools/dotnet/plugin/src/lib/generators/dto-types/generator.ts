import {
  addBarrelExport,
  addProjectImplicitDependencies,
  addProjectTarget,
  assertProjectIsBackendApp,
  assertProjectIsOfType,
  domainPathToName,
  findDomainProjectsOfType,
  getProjectDomain
} from '@cybertecpty/nx-utils';
import {
  formatFiles,
  getProjects,
  joinPathFragments,
  readProjectConfiguration,
  updateProjectConfiguration,
  type Tree
} from '@nx/devkit';
import { projectOpenApiDocument } from '../../utils/openapi';
import type { DtoTypesGeneratorOptions } from './schema';

/** The shared backend lib whose error shapes every domain's document carries. */
const API_UTILS_PROJECT = 'dotnet-api-utils';

/**
 * Configures a types lib to generate its DTO types (ADR 0017): adds a `dto-types` target that
 * reads the host app's OpenAPI document for the lib's domain, implicit dependencies on the
 * domain's api libs and the shared api utils, and the generated file's export from the lib's entry
 * point. The settings every `dto-types` target shares are in `targetDefaults` in `nx.json`.
 *
 * @throws when `project` is not a types lib or has no domain, `host` is not a backend app or
 * `host` has no `.csproj`.
 */
export async function dtoTypesGenerator(
  tree: Tree,
  rawOptions: DtoTypesGeneratorOptions
): Promise<void> {
  const { host, project } = rawOptions;

  let libConfig = readProjectConfiguration(tree, project);
  assertProjectIsOfType(libConfig, ['types']);
  const libDomain = getProjectDomain(libConfig, { assert: true });

  // The tag keeps a subdomain's `/`; the document and the generated file take the hyphenated name.
  const domainName = domainPathToName(libDomain);

  const hostConfig = readProjectConfiguration(tree, host);
  assertProjectIsBackendApp(hostConfig);

  const hostRoot = hostConfig.root;
  const hostDocument = projectOpenApiDocument(tree, hostConfig, domainName);

  libConfig = addProjectImplicitDependencies(
    libConfig,
    ...findDomainProjectsOfType(tree, libDomain, 'api').keys(),
    ...(getProjects(tree).has(API_UTILS_PROJECT) ? [API_UTILS_PROJECT] : [])
  );

  libConfig = addProjectTarget(libConfig, 'dto-types', {
    dependsOn: [`${host}:build`],
    inputs: [
      '...',
      { dependentTasksOutputFiles: `**/${hostDocument}` },
      `{workspaceRoot}/${hostRoot}/**/*.cs`,
      `{workspaceRoot}/${hostRoot}/*.csproj`
    ],
    options: {
      command: `openapi-typescript ${hostRoot}/obj/${hostDocument} --output {projectRoot}/src/lib/generated/${domainName}.ts --redocly redocly.yaml`
    }
  });

  updateProjectConfiguration(tree, project, libConfig);

  addBarrelExport(
    tree,
    joinPathFragments(libConfig.root, 'src/index.ts'),
    `export type * from './lib/generated/${domainName}';`
  );

  if (!rawOptions.skipFormat) {
    await formatFiles(tree);
  }
}

export default dtoTypesGenerator;
