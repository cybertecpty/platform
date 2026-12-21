import { formatFiles, type GeneratorCallback, type Tree } from '@nx/devkit';
import { wrapAngularDevkitSchematic } from '@nx/devkit/ngcli-adapter';
import { omit } from 'lodash-es';
import type { NgTailwindGeneratorOptions } from './schema';

/**
 * Sets up an existing Angular app for Tailwind CSS v4 by running the `tailwind` schematic of
 * `@schematics/angular`, the one behind `ng add tailwindcss`. The schematic imports Tailwind in the
 * app's stylesheet, registers `@tailwindcss/postcss` in the PostCSS configuration, and adds
 * `tailwindcss`, `@tailwindcss/postcss` and `postcss` as dev dependencies unless they are present.
 *
 * @returns The callback of the schematic, which installs any dependency it added.
 */
export async function ngTailwindGenerator(
  tree: Tree,
  rawOptions: NgTailwindGeneratorOptions
): Promise<GeneratorCallback> {
  const generator = wrapAngularDevkitSchematic('@schematics/angular', 'tailwind');
  const callback = await generator(
    tree,
    // Omit any custom options that the wrapped generator
    // doesn't support and would cause it to throw.
    omit(rawOptions, 'skipFormat')
  );

  if (!rawOptions.skipFormat) {
    await formatFiles(tree);
  }

  return callback;
}

export default ngTailwindGenerator;
