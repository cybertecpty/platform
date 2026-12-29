import {
  assertProjectIsOfPlatform,
  getProjectPlatforms,
  hasPlatformTag,
  isBackendProject,
  NX_PROJECT_PLATFORMS,
  platformTag
} from './project-platforms';

describe('platformTag', () => {
  it('returns the `platform:` tag', () => {
    expect(platformTag('backend')).toBe('platform:backend');
  });
});

describe('hasPlatformTag', () => {
  const project = { root: 'libs/x', tags: ['platform:frontend'] };

  it("matches the project's platform only", () => {
    expect(hasPlatformTag(project, 'frontend')).toBe(true);
    expect(hasPlatformTag(project, 'backend')).toBe(false);
  });
});

describe('isBackendProject', () => {
  it.each([
    { tags: ['platform:backend'], expected: true },
    { tags: ['platform:frontend'], expected: false },
    { tags: undefined, expected: false }
  ])('returns $expected for the tags $tags', ({ tags, expected }) => {
    expect(isBackendProject({ root: 'libs/x', tags })).toBe(expected);
  });
});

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

describe('assertProjectIsOfPlatform', () => {
  const project = { name: 'billing-ui', root: 'libs/x', tags: ['platform:frontend'] };

  it("accepts the project's platform", () => {
    expect(() => assertProjectIsOfPlatform(project, 'frontend')).not.toThrow();
  });

  it('names the project and the platform it was expected to have', () => {
    expect(() => assertProjectIsOfPlatform(project, 'backend')).toThrow(
      'Expected project "billing-ui" to be tagged with platform "backend"'
    );
  });
});
