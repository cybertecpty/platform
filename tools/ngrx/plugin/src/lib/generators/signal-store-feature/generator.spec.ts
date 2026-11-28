import { logger, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { vi } from 'vitest';
import { signalStoreFeatureGenerator } from './generator';
import type { SignalStoreFeatureGeneratorOptions } from './schema';

describe('signalStoreFeatureGenerator', () => {
  let tree: Tree;
  const options: SignalStoreFeatureGeneratorOptions = { name: 'test' };

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  });

  it('runs without throwing', async () => {
    await expect(signalStoreFeatureGenerator(tree, options)).resolves.toBeUndefined();
  });
});
