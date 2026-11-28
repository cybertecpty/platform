import { formatFiles, logger, type Tree } from '@nx/devkit';
import type { SignalStoreFeatureGeneratorOptions } from './schema';

/**
 * TODO: describe what the `signal-store-feature` generator scaffolds.
 */
export async function signalStoreFeatureGenerator(
  tree: Tree,
  rawOptions: SignalStoreFeatureGeneratorOptions
): Promise<void> {
  logger.info(`TODO: implement the "${rawOptions.name}" generator`);

  await formatFiles(tree);
}

export default signalStoreFeatureGenerator;
