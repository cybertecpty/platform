import { logger, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { vi } from 'vitest';
import { ngCompGenerator } from './generator';
import type { NgCompGeneratorOptions } from './schema';

describe('ngCompGenerator', () => {
  let tree: Tree;
  const options: NgCompGeneratorOptions = { name: 'test' };

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  });

  it('runs without throwing', async () => {
    await expect(ngCompGenerator(tree, options)).resolves.toBeUndefined();
  });
});
