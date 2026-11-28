import { formatFiles, logger, type Tree } from '@nx/devkit';
import type { NgPwaGeneratorOptions } from './schema';

/**
 * TODO: describe what the `ng-pwa` generator scaffolds.
 */
export async function ngPwaGenerator(tree: Tree, rawOptions: NgPwaGeneratorOptions): Promise<void> {
  logger.info(`TODO: implement the "${rawOptions.name}" generator`);

  await formatFiles(tree);
}

export default ngPwaGenerator;
