import type { NxProjectOptions } from '@cybertecpty/nx-types';
import {
  assertOwningApp,
  projectDirFromOpts,
  projectNameFromOpts,
  projectTagsFromOptions
} from '@cybertecpty/nx-utils';
import type { GeneratorCallback, Tree } from '@nx/devkit';
import {
  addProjectConfiguration,
  formatFiles,
  generateFiles,
  joinPathFragments,
  names
} from '@nx/devkit';
import { addToSolution } from '../../utils/add-to-solution';
import { assertDotnetLibOptions } from '../../utils/assert-dotnet-lib-options';
import type { DotnetLibGeneratorOptions } from './schema';

/**
 * Scaffolds a backend .NET class library that follows ADRs 0004, 0009 and 0017: the
 * directory and kebab-case Nx name come from the shared `nx-utils` helpers, the `.csproj` and its
 * assembly name and root namespace are the PascalCase form of that name, and a `project.json` beside
 * it carries the explicit `name` and the `platform:`, `type:` and `domain:` tags.
 *
 * The project is added to the root solution by the .NET CLI once the files are written.
 *
 * @throws when `type` is not a backend library type, `domain` is missing or malformed, `app` does
 * not name a backend app of the workspace, or the project already exists (`addProjectConfiguration` refuses a second project at the same root).
 */
export async function dotnetLibGenerator(
  tree: Tree,
  options: DotnetLibGeneratorOptions
): Promise<GeneratorCallback> {
  assertDotnetLibOptions(options);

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

  if (!options.skipFormat) {
    await formatFiles(tree);
  }

  return () => addToSolution(root, assemblyName);
}

export default dotnetLibGenerator;
