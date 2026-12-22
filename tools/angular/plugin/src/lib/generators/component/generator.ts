import type { NxProjectLibType } from '@cybertecpty/nx-types';
import {
  addProjectExport,
  assertFilesAbsent,
  assertValidName,
  getProjectType,
  isProjectOfType,
  projectSrcLibPath
} from '@cybertecpty/nx-utils';
import { componentGenerator as nxComponentGenerator } from '@nx/angular/generators';
import {
  formatFiles,
  joinPathFragments,
  readProjectConfiguration,
  type ProjectConfiguration,
  type Tree
} from '@nx/devkit';
import type { NgCompGeneratorOptions, NormalizedNgCompGeneratorOptions } from './schema';

/**
 * Creates an Angular component in a `core`, `feature` or `ui` library by running the `@nx/angular`
 * component generator, in the folder `path` names under the library's `src/lib`, and exports it
 * from the library's barrel unless `export` is false. A component with a default export is not
 * added to the barrel, because `export *` does not re-export a default.
 * Without a `path`, a component with both `inlineTemplate` and `inlineStyle` goes directly in
 * `src/lib`, and any other in `src/lib/{name}`.
 * Throws, and writes nothing, when `name` is not kebab-case starting with a letter, the project is
 * of another type, or the component's file already exists.
 */
export async function ngCompGenerator(
  tree: Tree,
  rawOptions: NgCompGeneratorOptions
): Promise<void> {
  assertValidName(rawOptions.name);

  const projectConfig = readProjectConfiguration(tree, rawOptions.project);

  assertValidProject(projectConfig);

  const directory = componentDirectory(projectConfig, rawOptions);
  const fileName = componentFileName(rawOptions);

  assertFilesAbsent(tree, directory, fileName);
  assertTemplateAndStyleAbsent(tree, directory, rawOptions);

  await nxComponentGenerator(tree, normalizeOptions(directory, rawOptions));

  if (!exportsThroughNx(rawOptions) && rawOptions.export !== false && !rawOptions.exportDefault) {
    addProjectExport(tree, projectConfig, joinPathFragments(directory, fileName));
  }

  if (!rawOptions.skipFormat) {
    await formatFiles(tree);
  }
}

export default ngCompGenerator;

/**
 * Throws when the component's template or style file already exists. The `@nx/angular` generator
 * writes both even for an inline component, then deletes them, so a file of the same name would be
 * lost.
 */
function assertTemplateAndStyleAbsent(
  tree: Tree,
  directory: string,
  rawOptions: NgCompGeneratorOptions
): void {
  const fileName = componentFileName(rawOptions);
  const existing = [
    `${fileName}${rawOptions.ngHtml ? '.ng' : ''}.html`,
    `${fileName}.${rawOptions.style ?? 'css'}`
  ]
    .map(file => joinPathFragments(directory, file))
    .filter(path => tree.exists(path));

  if (existing.length > 0) {
    throw new Error(
      `${existing.join(' and ')} already exist. Move them first, or choose a different \`name\` or location.`
    );
  }
}

/**
 * Ensures that the project is of a valid type for this generator. Throws an error if not.
 */
function assertValidProject(projectConfig: ProjectConfiguration): void {
  const validProjectTypes: NxProjectLibType[] = ['core', 'feature', 'ui'];

  if (!validProjectTypes.some(type => isProjectOfType(projectConfig, type))) {
    const projectType = getProjectType(projectConfig);

    throw new Error(
      `The project "${projectConfig.name}" is not a valid project type for this generator. Expected one of: ${validProjectTypes.join(
        ', '
      )}, but instead has ${projectType ? `type "${projectType}"` : 'no type tag'}.`
    );
  }
}

/**
 * The folder the component's files go in: `path` under the library's `src/lib`, or
 * `defaultFolder` when there is none.
 */
function componentDirectory(
  projectConfig: ProjectConfiguration,
  rawOptions: NgCompGeneratorOptions
): string {
  const projectSrcLib = projectSrcLibPath(projectConfig);
  const directory = joinPathFragments(projectSrcLib, rawOptions.path ?? defaultFolder(rawOptions));

  if (directory !== projectSrcLib && !directory.startsWith(`${projectSrcLib}/`)) {
    throw new Error(
      `The path "${rawOptions.path}" is outside the src/lib folder of the project "${projectConfig.name}".`
    );
  }

  return directory;
}

/**
 * The component's file name without its extension: `{name}`, or `{name}.{type}` when a `type` is
 * given.
 */
function componentFileName(rawOptions: NgCompGeneratorOptions): string {
  return rawOptions.type ? `${rawOptions.name}.${rawOptions.type}` : rawOptions.name;
}

/**
 * The folder under `src/lib` for a component given no `path`. One whose template and styles are
 * both inline has only its class and spec, so it goes in `src/lib` itself.
 */
function defaultFolder(rawOptions: NgCompGeneratorOptions): string {
  return rawOptions.inlineTemplate && rawOptions.inlineStyle ? '' : rawOptions.name;
}

/**
 * Whether the `@nx/angular` component generator does the exporting. It must for a component that is
 * not standalone: it also lists the component in its NgModule's `exports`, which this generator
 * does not.
 */
function exportsThroughNx(rawOptions: NgCompGeneratorOptions): boolean {
  return rawOptions.standalone === false;
}

/**
 * The options for the `@nx/angular` component generator. Its `path` is the component's file path
 * without an extension, so it ends in the name. It neither formats nor exports: this generator does
 * both, so the files are formatted once and an export is never added twice.
 */
function normalizeOptions(
  directory: string,
  rawOptions: NgCompGeneratorOptions
): NormalizedNgCompGeneratorOptions {
  return {
    ...rawOptions,
    export: exportsThroughNx(rawOptions) ? rawOptions.export : false,
    path: joinPathFragments(directory, rawOptions.name),
    skipFormat: true
  };
}
