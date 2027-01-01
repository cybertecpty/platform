import {
  addProjectExport,
  assertFilesAbsent,
  assertProjectIsOfType,
  assertValidName,
  projectSrcLibSubdirectory
} from '@cybertecpty/nx-utils';
import { componentGenerator as nxComponentGenerator } from '@nx/angular/generators';
import {
  formatFiles,
  joinPathFragments,
  readProjectConfiguration,
  type ProjectConfiguration,
  type Tree
} from '@nx/devkit';
import { SINGLE_FILE_COMPONENT_OPTIONS } from '../../defaults/single-file-component-options';
import type { NgCompGeneratorOptions, NormalizedNgCompGeneratorOptions } from './schema';

const COMPONENT_PROJECT_TYPES = ['core', 'feature', 'ui'] as const;

/**
 * Creates an Angular component in a `core`, `feature` or `ui` library by running the `@nx/angular`
 * component generator, in the folder `path` names under the library's `src/lib`, and exports it
 * from the library's barrel unless `export` is false. A component with a default export is not
 * added to the barrel, because `export *` does not re-export a default.
 * The template and styles are inline, and the styles CSS, unless the options say otherwise.
 * Without a `path`, such a component goes directly in `src/lib`, and one with a separate template
 * or style file in `src/lib/{name}`.
 * Throws, and writes nothing, when `name` is not kebab-case starting with a letter, the project is
 * of another type, or the component's file already exists. Without a `path`, both `src/lib` and
 * `src/lib/{name}` are checked for it.
 */
export async function ngCompGenerator(
  tree: Tree,
  rawOptions: NgCompGeneratorOptions
): Promise<void> {
  assertValidName(rawOptions.name);

  const options = { ...SINGLE_FILE_COMPONENT_OPTIONS, ...rawOptions };
  const projectConfig = readProjectConfiguration(tree, options.project);

  assertProjectIsOfType(projectConfig, COMPONENT_PROJECT_TYPES);

  const directory = componentDirectory(projectConfig, options);
  const fileName = componentFileName(options);

  assertFilesAbsent(tree, directory, fileName);
  assertAbsentFromDefaultFolders(tree, projectConfig, options);
  assertTemplateAndStyleAbsent(tree, directory, options);

  await nxComponentGenerator(tree, normalizeOptions(directory, options));

  if (!exportsThroughNx(options) && options.export !== false && !options.exportDefault) {
    addProjectExport(tree, projectConfig, joinPathFragments(directory, fileName));
  }

  if (!options.skipFormat) {
    await formatFiles(tree);
  }
}

export default ngCompGenerator;

/**
 * Throws when a component given no `path` already exists in either folder it could default to,
 * `src/lib` or `src/lib/{name}`. A second one would export the same class name from the barrel.
 */
function assertAbsentFromDefaultFolders(
  tree: Tree,
  projectConfig: ProjectConfiguration,
  rawOptions: NgCompGeneratorOptions
): void {
  if (rawOptions.path !== undefined) {
    return;
  }

  for (const folder of ['', rawOptions.name]) {
    assertFilesAbsent(
      tree,
      projectSrcLibSubdirectory(projectConfig, folder),
      componentFileName(rawOptions)
    );
  }
}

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
 * The folder the component's files go in: `path` under the library's `src/lib`, or
 * `defaultFolder` when there is none.
 */
function componentDirectory(
  projectConfig: ProjectConfiguration,
  rawOptions: NgCompGeneratorOptions
): string {
  return projectSrcLibSubdirectory(projectConfig, rawOptions.path ?? defaultFolder(rawOptions));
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
