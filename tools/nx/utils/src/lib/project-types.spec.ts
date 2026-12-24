import {
  assertProjectIsOfType,
  getProjectType,
  isProjectOfAnyType,
  isProjectOfType,
  NX_PROJECT_TYPES,
  stripProjectTypeFromName
} from './project-types';

describe('assertProjectIsOfType', () => {
  it.each(NX_PROJECT_TYPES)('accepts the recognized type %s by default', type => {
    expect(() => assertProjectIsOfType(type)).not.toThrow();
  });

  it('accepts a project whose type tag is one of the valid types', () => {
    expect(() =>
      assertProjectIsOfType({ root: 'libs/a', tags: ['platform:frontend', 'type:ui'] }, [
        'core',
        'ui'
      ])
    ).not.toThrow();
  });

  it('rejects a type that is not one of the valid types', () => {
    expect(() => assertProjectIsOfType('app', ['core', 'ui'])).toThrow(
      '`type` must be one of core, ui; received "app".'
    );
  });

  it('rejects a project whose type tag is not one of the valid types', () => {
    expect(() =>
      assertProjectIsOfType({ name: 'a', root: 'libs/a', tags: ['type:utils'] }, ['app'])
    ).toThrow('Project "a" must be of type app, but has type "utils".');
  });

  it('rejects a type tag that is not a recognized type by default', () => {
    expect(() => assertProjectIsOfType({ root: 'libs/a', tags: ['type:widget'] })).toThrow(
      'has type "widget"'
    );
  });

  it.each([
    ['no type tag', ['platform:frontend']],
    ['no tags', undefined]
  ])('rejects a project with %s', (_label, tags) => {
    expect(() => assertProjectIsOfType({ root: 'libs/a', tags })).toThrow('has no type tag');
  });
});

describe('getProjectType', () => {
  it('returns the value of the type tag', () => {
    expect(getProjectType({ tags: ['platform:frontend', 'type:feature'] })).toBe('feature');
  });

  it('returns the first type tag when there are several', () => {
    expect(getProjectType({ tags: ['type:ui', 'type:core'] })).toBe('ui');
  });

  it('returns undefined when there is no type tag', () => {
    expect(getProjectType({ tags: ['platform:frontend'] })).toBeUndefined();
  });

  it('returns undefined when the project has no tags', () => {
    expect(getProjectType({})).toBeUndefined();
  });
});

describe('isProjectOfAnyType', () => {
  const project = { tags: ['platform:frontend', 'type:ui'] };

  it('is true when the project is of one of the types', () => {
    expect(isProjectOfAnyType(project, ['core', 'ui'])).toBe(true);
  });

  it('is false when the project is of none of the types', () => {
    expect(isProjectOfAnyType(project, ['core', 'feature'])).toBe(false);
  });

  it('is false for an empty list of types', () => {
    expect(isProjectOfAnyType(project, [])).toBe(false);
  });

  it('is false for a project without tags', () => {
    expect(isProjectOfAnyType({}, ['ui'])).toBe(false);
  });

  it('matches any of several type tags', () => {
    expect(isProjectOfAnyType({ tags: ['type:ui', 'type:core'] }, ['core'])).toBe(true);
  });
});

describe('isProjectOfType', () => {
  it('is true for a project carrying the `type:{type}` tag', () => {
    expect(isProjectOfType({ tags: ['platform:tools', 'type:plugin'] }, 'plugin')).toBe(true);
  });

  it('is false for a project of another type', () => {
    expect(isProjectOfType({ tags: ['platform:tools', 'type:utils'] }, 'plugin')).toBe(false);
  });

  it('is false for a project without tags', () => {
    expect(isProjectOfType({}, 'plugin')).toBe(false);
  });

  it('matches only the `type` key, not the same value under another key', () => {
    expect(isProjectOfType({ tags: ['platform:plugin', 'domain:plugin'] }, 'plugin')).toBe(false);
  });
});

describe('stripProjectTypeFromName', () => {
  it('removes a recognized type suffix', () => {
    expect(stripProjectTypeFromName('game-collector-api')).toBe('game-collector');
  });

  it('removes a multi-segment type suffix', () => {
    expect(stripProjectTypeFromName('billing-checkout-data-access')).toBe('billing-checkout');
  });

  it('leaves a name with no recognized type suffix unchanged', () => {
    expect(stripProjectTypeFromName('legacy-checkout-lib')).toBe('legacy-checkout-lib');
  });

  it.each(NX_PROJECT_TYPES)('removes every recognized type suffix, including %s', type => {
    expect(stripProjectTypeFromName(`sample-${type}`)).toBe('sample');
  });
});
