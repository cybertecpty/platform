import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import { vi } from 'vitest';
import { addProjectReference, csprojPath, findProjectCsproj } from './csproj';

describe('addProjectReference', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('references one .csproj from another with the .NET CLI', async () => {
    const runCommand = vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: true });

    await addProjectReference('apps/shop/api/ShopApi.csproj', 'libs/billing/api/BillingApi.csproj');

    expect(runCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        command: 'dotnet',
        args: [
          'add',
          'apps/shop/api/ShopApi.csproj',
          'reference',
          'libs/billing/api/BillingApi.csproj'
        ]
      })
    );
  });

  it('throws when the .NET CLI fails', async () => {
    vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: false });

    await expect(addProjectReference('a/A.csproj', 'b/B.csproj')).rejects.toThrow(
      'could not be referenced'
    );
  });
});

describe('csprojPath', () => {
  it('names the .csproj after the assembly, inside the project root', () => {
    expect(csprojPath('libs/billing/api', 'BillingApi')).toBe('libs/billing/api/BillingApi.csproj');
  });
});

describe('findProjectCsproj', () => {
  it('returns the path of the .csproj in the folder', () => {
    const tree = createWorkspaceTreeFixture();
    tree.write('apps/shop/api/Program.cs', '');
    tree.write('apps/shop/api/ShopApi.csproj', '');

    expect(findProjectCsproj(tree, 'apps/shop/api')).toBe('apps/shop/api/ShopApi.csproj');
  });

  it('throws when the folder has none', () => {
    expect(() => findProjectCsproj(createWorkspaceTreeFixture(), 'apps/shop/api')).toThrow(
      'No .csproj in apps/shop/api'
    );
  });
});
