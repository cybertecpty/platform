import {
  addProjectExport,
  assertFilesAbsent,
  assertProjectIsOfType,
  assertValidName,
  projectSrcLibSubdirectory
} from '@cybertecpty/nx-utils';
import {
  formatFiles,
  generateFiles,
  joinPathFragments,
  names,
  readProjectConfiguration,
  type Tree
} from '@nx/devkit';
import { SIGNAL_STORE_PROJECT_TYPES } from '../../utils/signal-store-libs';
import type {
  NormalizedSignalStoreFeatureGeneratorOptions,
  SignalStoreFeatureGeneratorOptions
} from './schema';

/**
 * Scaffolds an NgRx signal store feature and its spec in the `lib` folder of a project's source
 * root, under `directory`, and exports the feature from the project's barrel unless `export` is
 * false.
 *
 * It does not install `@ngrx/signals`; the workspace has to have it.
 *
 * @throws when `name` is not kebab-case starting with a letter, or starts with `with-`; when
 * `project` is not of a type in `SIGNAL_STORE_PROJECT_TYPES`; or when the feature or its spec already
 * exists.
 */
export async function signalStoreFeatureGenerator(
  tree: Tree,
  rawOptions: SignalStoreFeatureGeneratorOptions
): Promise<void> {
  const options = normalizeOpts(rawOptions);

  assertValidName(options.name);

  if (options.name.startsWith('with-')) {
    throw new Error(
      `Invalid name "${options.name}". Leave off the "with-" prefix; it is added for you.`
    );
  }

  const projectConfig = readProjectConfiguration(tree, options.project);

  assertProjectIsOfType(projectConfig, SIGNAL_STORE_PROJECT_TYPES);

  const targetDir = projectSrcLibSubdirectory(projectConfig, options.directory);
  const { className } = names(options.name);

  const featureName = `with${className}`;
  const fileName = `with-${options.name}`;

  assertFilesAbsent(tree, targetDir, fileName);

  generateFiles(tree, joinPathFragments(__dirname, 'files'), targetDir, {
    ...options,
    className,
    fileName,
    featureName,
    tmpl: ''
  });

  if (options.export) {
    addProjectExport(tree, projectConfig, joinPathFragments(targetDir, fileName));
  }

  if (!options.skipFormat) {
    await formatFiles(tree);
  }
}

function normalizeOpts(
  options: SignalStoreFeatureGeneratorOptions
): NormalizedSignalStoreFeatureGeneratorOptions {
  return {
    ...options,
    directory: options.directory ?? '',
    export: options.export ?? true
  };
}

export default signalStoreFeatureGenerator;
