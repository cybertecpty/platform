import { formatFiles, type GeneratorCallback, type Tree } from '@nx/devkit';
import { wrapAngularDevkitSchematic } from '@nx/devkit/ngcli-adapter';
import { omit } from 'lodash-es';
import type { NgPwaGeneratorOptions } from './schema';

/**
 * Sets up an existing Angular app as a PWA by running the `@angular/pwa` schematic on it. The
 * schematic adds the web app manifest and icons, links the manifest from `index.html`, and sets up
 * the service worker. `@angular/pwa` must already be installed.
 *
 * @returns The callback of the schematic, which installs any dependency it added.
 */
export async function ngPwaGenerator(
  tree: Tree,
  rawOptions: NgPwaGeneratorOptions
): Promise<GeneratorCallback> {
  const generator = wrapAngularDevkitSchematic('@angular/pwa', 'pwa');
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

export default ngPwaGenerator;
