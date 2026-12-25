import { assertValidName, projectNameFromOpts, stripProjectTypeFromName } from './project-names';
import { projectDirFromOpts } from './project-options';
import { NX_PROJECT_TYPES } from './project-types';

describe('assertValidName', () => {
  it.each(['book-search', 'books', 'book2', 'book-2fa'])('accepts %s', name => {
    expect(() => assertValidName(name)).not.toThrow();
  });

  it.each(['2fa', '-book', 'book-', 'Book', 'book search', 'book--search', ''])(
    'rejects "%s"',
    name => {
      expect(() => assertValidName(name)).toThrow(`Invalid name "${name}".`);
    }
  );
});

describe('projectNameFromOpts', () => {
  it('throws when none of domain, group, or name are provided', () => {
    expect(() => projectNameFromOpts({ platform: 'shared', type: 'utils' })).toThrow(
      'At least one of `domain`, `group`, or `name` must be provided to derive a project name.'
    );
  });

  it('derives `<domain>-<type>` when only domain is provided', () => {
    expect(
      projectNameFromOpts({ domain: 'game-collector', platform: 'backend', type: 'api' })
    ).toBe('game-collector-api');
  });

  it('folds subdomains into the domain segment', () => {
    expect(
      projectNameFromOpts({
        domain: 'billing/checkout',
        platform: 'backend',
        type: 'data-access'
      })
    ).toBe('billing-checkout-data-access');
  });

  it('derives `<group>-<type>` when only group is provided (tools convention)', () => {
    expect(projectNameFromOpts({ group: 'git', platform: 'tools', type: 'utils' })).toBe(
      'git-utils'
    );
  });

  it('derives `<domain>-<group>-<type>` when both domain and group are provided', () => {
    expect(
      projectNameFromOpts({
        domain: 'game-collector',
        group: 'admin',
        platform: 'frontend',
        type: 'ui'
      })
    ).toBe('game-collector-admin-ui');
  });

  it('drops the `shared` domain from the name when no group is provided', () => {
    expect(projectNameFromOpts({ domain: 'shared', platform: 'shared', type: 'utils' })).toBe(
      'utils'
    );
  });

  it('drops the `shared` domain from the name once a group is provided', () => {
    expect(
      projectNameFromOpts({
        domain: 'shared',
        group: 'design-system',
        platform: 'shared',
        type: 'ui'
      })
    ).toBe('design-system-ui');
  });

  it('returns `name` verbatim, bypassing the derivation formula entirely', () => {
    expect(
      projectNameFromOpts({
        domain: 'billing',
        group: 'checkout',
        name: 'legacy-checkout-lib',
        platform: 'backend',
        type: 'services'
      })
    ).toBe('legacy-checkout-lib');
  });

  it('accepts `name` alone with no domain or group', () => {
    expect(projectNameFromOpts({ name: 'legacy-lib', platform: 'shared', type: 'utils' })).toBe(
      'legacy-lib'
    );
  });

  it('returns `name` exclusively for app projects', () => {
    expect(projectNameFromOpts({ name: 'game-collector', platform: 'frontend', type: 'app' })).toBe(
      'game-collector'
    );
  });

  it('ignores domain/group when deriving an app project name', () => {
    expect(
      projectNameFromOpts({
        domain: 'game-collector',
        group: 'admin',
        name: 'game-collector-admin-app',
        platform: 'frontend',
        type: 'app'
      })
    ).toBe('game-collector-admin-app');
  });

  it('throws for an app project with no `name`, even when domain/group are provided', () => {
    expect(() =>
      projectNameFromOpts({
        domain: 'game-collector',
        group: 'admin',
        platform: 'frontend',
        type: 'app'
      })
    ).toThrow('`name` must be provided to derive a project name for app projects.');
  });

  it('joins the segments of a multi-segment group with hyphens', () => {
    expect(
      projectNameFromOpts({
        domain: 'shared',
        group: 'angular/logging',
        platform: 'frontend',
        type: 'utils'
      })
    ).toBe('angular-logging-utils');
  });

  it('derives the same name for `angular/logging` and `angular-logging` at different paths', () => {
    const nested = {
      domain: 'shared',
      group: 'angular/logging',
      platform: 'frontend',
      type: 'utils'
    } as const;
    const hyphenated = { ...nested, group: 'angular-logging' };

    expect(projectNameFromOpts(nested)).toBe(projectNameFromOpts(hyphenated));
    expect(projectDirFromOpts(nested)).not.toBe(projectDirFromOpts(hyphenated));
  });

  it.each(['/foo', 'foo/', 'foo//bar', 'foo/Bar'])('throws for the malformed group "%s"', group => {
    expect(() =>
      projectNameFromOpts({ domain: 'billing', group, platform: 'backend', type: 'services' })
    ).toThrow('`group` segment');
  });

  it('throws for an uppercase group', () => {
    expect(() =>
      projectNameFromOpts({
        domain: 'billing',
        group: 'Orchestration',
        platform: 'backend',
        type: 'services'
      })
    ).toThrow(
      '`group` segment "Orchestration" must be lowercase alphanumeric words joined by single hyphens.'
    );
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
