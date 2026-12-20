import * as nxUtils from '@cybertecpty/nx-utils';
import { vi } from 'vitest';
import { addToSolution } from './add-to-solution';

describe('addToSolution', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds the .csproj to the root solution in a folder named after its directory', async () => {
    const runCommand = vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: true });

    await addToSolution('libs/gaming-collection/api', 'GamingCollectionApi');

    expect(runCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        command: 'dotnet',
        args: [
          'sln',
          'Platform.slnx',
          'add',
          'libs/gaming-collection/api/GamingCollectionApi.csproj',
          '--solution-folder',
          'libs/gaming-collection/api'
        ]
      })
    );
  });

  it('throws when the .NET CLI fails', async () => {
    vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: false });

    await expect(addToSolution('libs/billing/api', 'BillingApi')).rejects.toThrow(
      'could not be added to Platform.slnx'
    );
  });
});
