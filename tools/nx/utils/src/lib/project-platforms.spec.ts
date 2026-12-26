import { getProjectPlatforms, NX_PROJECT_PLATFORMS } from './project-platforms';

describe('NX_PROJECT_PLATFORMS', () => {
  it('lists every recognized platform, sorted', () => {
    expect([...NX_PROJECT_PLATFORMS]).toEqual(['backend', 'frontend', 'shared', 'tools']);
  });
});

describe('getProjectPlatforms', () => {
  it("returns the value of a project's platform tag", () => {
    expect(getProjectPlatforms({ root: 'libs/x', tags: ['type:ui', 'platform:frontend'] })).toEqual(
      ['frontend']
    );
  });

  it('returns every platform tag in order', () => {
    expect(
      getProjectPlatforms({ root: 'libs/x', tags: ['platform:frontend', 'platform:backend'] })
    ).toEqual(['frontend', 'backend']);
  });

  it.each([{ tags: undefined }, { tags: ['type:ui'] }])(
    'returns nothing for the tags $tags',
    ({ tags }) => {
      expect(getProjectPlatforms({ root: 'libs/x', tags })).toEqual([]);
    }
  );
});
