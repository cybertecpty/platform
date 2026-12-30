import { readJson } from '@nx/devkit';
import { createWorkspaceTreeFixture } from './workspace-tree-fixture';

describe('workspace-tree-fixture', () => {
  describe('createWorkspaceTreeFixture', () => {
    it('seeds `tsconfig.base.json` paths from the given entries', () => {
      const tree = createWorkspaceTreeFixture({
        tsConfigPaths: { '@cybertecpty/existing': ['./tools/existing/src/index.ts'] }
      });

      expect(readJson(tree, 'tsconfig.base.json').compilerOptions.paths).toEqual({
        '@cybertecpty/existing': ['./tools/existing/src/index.ts']
      });
    });

    it('seeds no paths by default', () => {
      const tree = createWorkspaceTreeFixture();

      expect(readJson(tree, 'tsconfig.base.json').compilerOptions.paths).toEqual({});
    });

    it('formats with Prettier, as this workspace does', () => {
      const tree = createWorkspaceTreeFixture();

      expect(tree.exists('.oxfmtrc.json')).toBe(false);
      expect(readJson(tree, '.prettierrc')).toEqual({ singleQuote: true });
    });

    it('is an otherwise empty workspace', () => {
      const tree = createWorkspaceTreeFixture();

      expect(tree.exists('nx.json')).toBe(true);
      expect(readJson(tree, 'package.json')).toBeDefined();
    });
  });
});
