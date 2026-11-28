import { addProjectExport, projectSrcLibPath } from '@cybertecpty/nx-utils';
import {
  formatFiles,
  generateFiles,
  joinPathFragments,
  names,
  readProjectConfiguration,
  type Tree
} from '@nx/devkit';
import { startCase } from 'lodash-es';
import { assertFilesAbsent } from '../../utils/assert-files-absent';
import { assertValidName } from '../../utils/assert-valid-name';
import { assertValidProjectType } from '../../utils/assert-valid-project-type';
import type { NormalizedSignalStoreGeneratorOptions, SignalStoreGeneratorOptions } from './schema';

/**
 * Scaffolds an NgRx signal store and its spec in the `lib` folder of a project's source root, under
 * `directory`, and exports the store from the project's barrel unless `export` is false.
 *
 * It does not install `@ngrx/signals`; the workspace has to have it.
 *
 * @throws when `name` is not kebab-case starting with a letter, or when `project` is tagged
 * `type:testing` or `type:types`.
 */
export async function signalStoreGenerator(
  tree: Tree,
  rawOptions: SignalStoreGeneratorOptions
): Promise<void> {
  const options = normalizeOpts(rawOptions);

  assertValidName(options.name);

  const projectConfig = readProjectConfiguration(tree, options.project);

  assertValidProjectType(projectConfig);

  const srcLibDir = projectSrcLibPath(projectConfig);
  const targetDir = joinPathFragments(srcLibDir, options.directory);
  const { className, propertyName } = names(options.name);

  const storeClassName = `${className}Store`;
  const fileName = `${options.name}-store`;
  const testProviders = [
    ...(options.providedInRoot ? [] : [storeClassName]),
    ...(options.skipLogger ? [] : ["provideLogger('test')"])
  ];

  assertFilesAbsent(tree, targetDir, fileName);

  generateFiles(tree, joinPathFragments(__dirname, 'files'), targetDir, {
    ...options,
    className,
    fileName,
    propertyName,
    storeClassName,
    testProviders,
    titleName: startCase(options.name),
    tmpl: ''
  });

  if (options.export) {
    addProjectExport(tree, projectConfig, joinPathFragments(targetDir, fileName));
  }

  if (!options.skipFormat) {
    await formatFiles(tree);
  }
}

export default signalStoreGenerator;

function normalizeOpts(
  options: SignalStoreGeneratorOptions
): NormalizedSignalStoreGeneratorOptions {
  return {
    ...options,
    addEntities: options.addEntities ?? false,
    directory: options.directory || 'stores',
    export: options.export ?? true,
    providedInRoot: options.providedInRoot ?? true,
    skipEvents: options.skipEvents ?? false,
    skipLogger: options.skipLogger ?? false
  };
}
