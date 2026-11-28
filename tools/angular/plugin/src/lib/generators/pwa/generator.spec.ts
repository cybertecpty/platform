import { logger, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { vi } from 'vitest';
import { ngPwaGenerator } from './generator';
import type { NgPwaGeneratorOptions } from './schema';

describe('ngPwaGenerator', () => {
  let tree: Tree;
  const options: NgPwaGeneratorOptions = { name: 'test' };

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  });

  it('runs without throwing', async () => {
    await expect(ngPwaGenerator(tree, options)).resolves.toBeUndefined();
  });
});
