import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import { findCsproj } from './find-csproj';

describe('findCsproj', () => {
  it('returns the path of the .csproj in the folder', () => {
    const tree = createWorkspaceTreeFixture();
    tree.write('apps/shop/api/Program.cs', '');
    tree.write('apps/shop/api/ShopApi.csproj', '');

    expect(findCsproj(tree, 'apps/shop/api')).toBe('apps/shop/api/ShopApi.csproj');
  });

  it('throws when the folder has none', () => {
    expect(() => findCsproj(createWorkspaceTreeFixture(), 'apps/shop/api')).toThrow(
      'No .csproj in apps/shop/api'
    );
  });
});
