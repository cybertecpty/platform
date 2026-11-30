import { getPackageJsonPath } from './generator.utils';

describe('getPackageJsonPath', () => {
  it('returns the workspace-relative package.json path inside dir', () => {
    expect(getPackageJsonPath('libs/tools')).toBe('libs/tools/package.json');
  });

  it('normalizes a trailing slash and a leading ./', () => {
    expect(getPackageJsonPath('./libs/tools/')).toBe('libs/tools/package.json');
  });
});
