import { formatFiles, logger, type Tree } from '@nx/devkit';
import type { NgCompGeneratorOptions } from './schema';

/**
 * TODO: describe what the `ng-comp` generator scaffolds.
 */
export async function ngCompGenerator(
  tree: Tree,
  rawOptions: NgCompGeneratorOptions
): Promise<void> {
  logger.info(`TODO: implement the "${rawOptions.name}" generator`);

  await formatFiles(tree);
}

export default ngCompGenerator;
