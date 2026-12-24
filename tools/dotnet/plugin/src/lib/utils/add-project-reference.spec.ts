import * as nxUtils from '@cybertecpty/nx-utils';
import { vi } from 'vitest';
import { addProjectReference } from './add-project-reference';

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
