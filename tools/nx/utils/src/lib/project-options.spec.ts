import { NxProjectOptions } from '@cybertecpty/nx-types';
import { logger } from '@nx/devkit';
import { MockInstance } from 'vitest';
import {
  assertGroupOnlyInSharedDomain,
  assertTagsSetNoDerivedKey,
  determineTopLevelProjectDir,
  forceTestingLibNotBuildable,
  normalizeProjectOptions,
  projectDirFromOpts,
  projectTagsFromOptions
} from './project-options';
import { formatProjectTags } from './project-tags';

describe('project-options', () => {
  describe('determineTopLevelProjectDir', () => {
    it('returns apps/<app> for a lib owned by an app', () => {
      expect(
        determineTopLevelProjectDir({
          app: 'cybertec-io',
          domain: 'billing',
          platform: 'frontend',
          type: 'ui'
        })
      ).toBe('apps/cybertec-io');
    });

    it('returns apps for an app project', () => {
      expect(
        determineTopLevelProjectDir({ name: 'game-collector', platform: 'frontend', type: 'app' })
      ).toBe('apps');
    });

    it('returns apps for an app project even when the platform is tools', () => {
      expect(determineTopLevelProjectDir({ name: 'admin', platform: 'tools', type: 'app' })).toBe(
        'apps'
      );
    });

    it('returns tools for a tools-scoped project', () => {
      expect(determineTopLevelProjectDir({ group: 'git', platform: 'tools', type: 'utils' })).toBe(
        'tools'
      );
    });

    it('returns libs for a library project', () => {
      expect(
        determineTopLevelProjectDir({ domain: 'billing', platform: 'backend', type: 'api' })
      ).toBe('libs');
    });
  });

  describe('forceTestingLibNotBuildable', () => {
    let warnSpy: MockInstance;

    beforeEach(() => {
      warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
      warnSpy.mockRestore();
    });

    it('downgrades a requested js bundler on a testing lib to "none" and warns', () => {
      const result = forceTestingLibNotBuildable({
        name: 'test-helpers-testing',
        option: 'bundler',
        type: 'testing',
        value: 'tsc'
      });

      expect(result).toBe('none');
      expect(warnSpy).toHaveBeenCalledWith(
        'The "testing" library type cannot be buildable. Setting bundler to "none" for project "test-helpers-testing".'
      );
    });

    it.each(['buildable', 'publishable'] as const)(
      'downgrades `%s: true` on a testing lib to false and warns',
      option => {
        const result = forceTestingLibNotBuildable({
          name: 'test-helpers-testing',
          option,
          type: 'testing',
          value: true
        });

        expect(result).toBe(false);
        expect(warnSpy).toHaveBeenCalledWith(
          `The "testing" library type cannot be buildable. Setting ${option} to false for project "test-helpers-testing".`
        );
      }
    );

    it.each([
      ['bundler', 'none'],
      ['bundler', undefined],
      ['buildable', false],
      ['publishable', undefined]
    ] as const)(
      'leaves a non-buildable testing lib (%s: %s) alone without warning',
      (option, value) => {
        const result = forceTestingLibNotBuildable({
          name: 'test-helpers-testing',
          option,
          type: 'testing',
          value
        });

        expect(result).toBe(value);
        expect(warnSpy).not.toHaveBeenCalled();
      }
    );

    it('leaves a non-testing lib’s requested value untouched without warning', () => {
      expect(
        forceTestingLibNotBuildable({
          name: 'billing-utils',
          option: 'bundler',
          type: 'utils',
          value: 'vite'
        })
      ).toBe('vite');
      expect(
        forceTestingLibNotBuildable({
          name: 'billing-utils',
          option: 'buildable',
          type: 'utils',
          value: true
        })
      ).toBe(true);
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('normalizeProjectOptions', () => {
    it('fills in the derived name, directory, and tag string', () => {
      expect(
        normalizeProjectOptions({ domain: 'billing', platform: 'backend', type: 'api' })
      ).toEqual({
        domain: 'billing',
        platform: 'backend',
        type: 'api',
        directory: 'libs/billing/api',
        name: 'billing-api',
        tags: 'app:any,domain:billing,platform:backend,type:api'
      });
    });

    it('folds any freeform `tags` into the generated tag string', () => {
      const result = normalizeProjectOptions({
        name: 'legacy-lib',
        platform: 'shared',
        type: 'utils',
        tags: 'custom:one'
      });

      expect(result.tags).toBe('custom:one,domain:shared,platform:shared,type:utils');
    });

    it('derives an app project directory and name from `name` alone', () => {
      const result = normalizeProjectOptions({ name: 'vault', platform: 'frontend', type: 'app' });

      expect(result).toMatchObject({
        directory: 'apps/vault',
        name: 'vault',
        tags: 'platform:frontend,type:app'
      });
    });

    it('throws when neither domain, group, nor name are provided for a library', () => {
      expect(() => normalizeProjectOptions({ platform: 'shared', type: 'utils' })).toThrow(
        'At least one of `domain`, `group`, or `name` must be provided to derive a project name.'
      );
    });
  });

  describe('projectDirFromOpts', () => {
    it('places a library under libs/<domain>/<type>', () => {
      expect(
        projectDirFromOpts({ domain: 'game-collector', platform: 'backend', type: 'api' })
      ).toBe('libs/game-collector/api');
    });

    it('folds subdomains into nested directories', () => {
      expect(
        projectDirFromOpts({ domain: 'billing/checkout', platform: 'backend', type: 'data-access' })
      ).toBe('libs/billing/checkout/data-access');
    });

    it('inserts the group between the domain and the type', () => {
      expect(
        projectDirFromOpts({
          domain: 'shared',
          group: 'design-system',
          platform: 'shared',
          type: 'ui'
        })
      ).toBe('libs/shared/design-system/ui');
    });

    it('places a lib owned by an app under apps/<app>/<domain>/<type>', () => {
      expect(
        projectDirFromOpts({
          app: 'cybertec-io',
          domain: 'billing/checkout',
          platform: 'frontend',
          type: 'feature'
        })
      ).toBe('apps/cybertec-io/billing/checkout/feature');
    });

    it('keeps the directory when `name` overrides the name of a lib owned by an app', () => {
      expect(
        projectDirFromOpts({
          app: 'cybertec-io',
          domain: 'billing',
          name: 'custom',
          platform: 'frontend',
          type: 'ui'
        })
      ).toBe('apps/cybertec-io/billing/ui');
    });

    it('rejects an app-owned lib in the shared domain before deriving a directory', () => {
      expect(() =>
        projectDirFromOpts({
          app: 'cybertec-io',
          domain: 'shared',
          platform: 'frontend',
          type: 'ui'
        })
      ).toThrow('`app` cannot be set for the `shared` domain');
    });

    it('places a tools project under tools/<group>/<type>', () => {
      expect(projectDirFromOpts({ group: 'git', platform: 'tools', type: 'utils' })).toBe(
        'tools/git/utils'
      );
    });

    it('places an app under apps/<name>, ignoring domain and group', () => {
      expect(
        projectDirFromOpts({
          domain: 'game-collector',
          group: 'admin',
          name: 'game-collector-admin',
          platform: 'frontend',
          type: 'app'
        })
      ).toBe('apps/game-collector-admin');
    });

    it('throws for an app project with no `name`', () => {
      expect(() => projectDirFromOpts({ platform: 'frontend', type: 'app' })).toThrow(
        '`name` must be provided to derive a project directory for app projects.'
      );
    });

    it('throws when none of domain, group, or name are provided', () => {
      expect(() => projectDirFromOpts({ platform: 'backend', type: 'api' })).toThrow(
        'At least one of `domain`, `group`, or `name` must be provided to derive a project directory.'
      );
    });

    it('rejects a malformed domain the same way projectNameFromOpts does', () => {
      expect(() =>
        projectDirFromOpts({ domain: 'billing//checkout', platform: 'backend', type: 'api' })
      ).toThrow(
        '`domain` segment "" must be lowercase alphanumeric words joined by single hyphens.'
      );
    });

    it('rejects an uppercase domain segment', () => {
      expect(() =>
        projectDirFromOpts({ domain: 'Billing', platform: 'backend', type: 'api' })
      ).toThrow(
        '`domain` segment "Billing" must be lowercase alphanumeric words joined by single hyphens.'
      );
    });

    it('nests a multi-segment group between the domain and the type', () => {
      expect(
        projectDirFromOpts({
          domain: 'shared',
          group: 'angular/logging',
          platform: 'frontend',
          type: 'utils'
        })
      ).toBe('libs/shared/angular/logging/utils');
    });

    it('nests a multi-segment group under a tools project', () => {
      expect(projectDirFromOpts({ group: 'git/hooks', platform: 'tools', type: 'utils' })).toBe(
        'tools/git/hooks/utils'
      );
    });

    it.each(['/foo', 'foo/', 'foo//bar', 'foo/Bar'])('rejects the malformed group "%s"', group => {
      expect(() =>
        projectDirFromOpts({ domain: 'shared', group, platform: 'backend', type: 'services' })
      ).toThrow('`group` segment');
    });
  });

  describe('assertGroupOnlyInSharedDomain', () => {
    it.each([
      ['billing', 'cart', '--domain=billing/cart'],
      ['billing/checkout', 'format/currency', '--domain=billing/checkout/format/currency'],
      ['shared/angular', 'logging', '--domain=shared --group=angular/logging']
    ])('rejects a group in %s, suggesting what to use', (domain, group, suggestion) => {
      expect(() =>
        assertGroupOnlyInSharedDomain({ domain, group, platform: 'shared', type: 'utils' })
      ).toThrow(`\`--group\` is only allowed in the \`shared\` domain. Use \`${suggestion}\``);
    });

    it.each<[string, NxProjectOptions]>([
      [
        'the `shared` domain',
        { domain: 'shared', group: 'git', platform: 'shared', type: 'utils' }
      ],
      ['an omitted domain', { group: 'git', platform: 'shared', type: 'utils' }],
      ['a `tools` project', { group: 'nx', platform: 'tools', type: 'plugin' }],
      ['no group', { domain: 'billing', platform: 'shared', type: 'utils' }]
    ])('allows %s', (_case, options) => {
      expect(() => assertGroupOnlyInSharedDomain(options)).not.toThrow();
    });
  });

  describe('assertTagsSetNoDerivedKey', () => {
    it.each(['app:gamers-source', 'domain:shared', 'platform:shared', 'type:app'])(
      'rejects `%s`',
      tag => {
        expect(() => assertTagsSetNoDerivedKey({ tags: tag })).toThrow(
          `\`--tags\` cannot set \`${tag}\``
        );
      }
    );

    it('names every derived tag among others, ignoring spaces', () => {
      expect(() => assertTagsSetNoDerivedKey({ tags: 'lint:strict, type:app, app:any' })).toThrow(
        '`--tags` cannot set `app:any`, `type:app`'
      );
    });

    it.each([undefined, '', 'lint:strict,types:x'])('allows %j', tags => {
      expect(() => assertTagsSetNoDerivedKey({ tags })).not.toThrow();
    });
  });

  describe('projectTagsFromOptions', () => {
    it('creates tags from project options, defaulting domain to shared for lib types', () => {
      const options: NxProjectOptions = {
        name: 'material',
        type: 'ui',
        platform: 'shared',
        tags: 'custom:tag1,custom:tag2'
      };

      expect(formatProjectTags(projectTagsFromOptions(options))).toBe(
        'custom:tag1,custom:tag2,domain:shared,platform:shared,type:ui'
      );
    });

    it('tags the project with `platform:` and never with `scope:`', () => {
      const tags = projectTagsFromOptions({ name: 'game', type: 'types', platform: 'backend' });

      expect(tags).toContain('platform:backend');
      expect(tags.some(tag => tag.startsWith('scope:'))).toBe(false);
    });

    it('includes the explicit domain tag when provided', () => {
      const options: NxProjectOptions = {
        name: 'game',
        type: 'types',
        platform: 'shared',
        domain: 'atlas'
      };

      expect(projectTagsFromOptions(options)).toEqual([
        'app:any',
        'domain:atlas',
        'platform:shared',
        'type:types'
      ]);
    });

    it.each(['billing', 'billing/checkout'])(
      'adds `app:any` for a lib of the product domain %s under `libs`',
      domain => {
        expect(
          projectTagsFromOptions({ domain, name: 'x', platform: 'shared', type: 'types' })
        ).toContain('app:any');
      }
    );

    it.each<NxProjectOptions>([
      { domain: 'shared', platform: 'shared', type: 'utils' },
      { platform: 'shared', type: 'utils' },
      { domain: 'billing', platform: 'tools', type: 'utils' },
      { domain: 'billing', name: 'vault', platform: 'frontend', type: 'app' },
      { app: 'vault', domain: 'billing', platform: 'frontend', type: 'ui' }
    ])('does not add `app:any` for %o', options => {
      expect(projectTagsFromOptions(options)).not.toContain('app:any');
    });

    it('adds `app:<app>` for a lib owned by an app', () => {
      const options: NxProjectOptions = {
        app: 'cybertec-io',
        domain: 'billing',
        name: 'billing-ui',
        platform: 'frontend',
        type: 'ui'
      };

      expect(projectTagsFromOptions(options)).toEqual([
        'app:cybertec-io',
        'domain:billing',
        'platform:frontend',
        'type:ui'
      ]);
    });

    it('adds `app:<app>` and no domain tag for an app project', () => {
      expect(
        projectTagsFromOptions({ app: 'vault', name: 'vault', platform: 'frontend', type: 'app' })
      ).toEqual(['app:vault', 'platform:frontend', 'type:app']);
    });

    it('rejects `app` with the `shared` domain', () => {
      expect(() =>
        projectTagsFromOptions({ app: 'cybertec-io', name: 'x', platform: 'frontend', type: 'ui' })
      ).toThrow('`app` cannot be set for the `shared` domain');
    });

    it('compounds a multi-segment (subdomain) domain into one domain tag that keeps the `/`', () => {
      const options: NxProjectOptions = {
        name: 'checkout',
        type: 'services',
        platform: 'backend',
        domain: 'billing/checkout'
      };

      expect(projectTagsFromOptions(options)).toEqual([
        'app:any',
        'domain:billing/checkout',
        'platform:backend',
        'type:services'
      ]);
    });

    it('throws for a malformed multi-segment domain', () => {
      const options: NxProjectOptions = {
        name: 'checkout',
        type: 'services',
        platform: 'backend',
        domain: 'billing//checkout'
      };

      expect(() => projectTagsFromOptions(options)).toThrow(
        '`domain` segment "" must be lowercase alphanumeric words joined by single hyphens.'
      );
    });

    it('does not add a domain tag for app projects when domain is unspecified', () => {
      const options: NxProjectOptions = { name: 'vault', type: 'app', platform: 'frontend' };

      expect(projectTagsFromOptions(options)).toEqual(['platform:frontend', 'type:app']);
    });

    it('includes the explicit domain tag for app projects when provided', () => {
      const options: NxProjectOptions = {
        name: 'vault',
        type: 'app',
        platform: 'frontend',
        domain: 'vault'
      };

      expect(projectTagsFromOptions(options)).toEqual([
        'domain:vault',
        'platform:frontend',
        'type:app'
      ]);
    });

    it('does not add a domain tag for tools projects when domain is unspecified', () => {
      const options: NxProjectOptions = { name: 'github', type: 'utils', platform: 'tools' };

      expect(projectTagsFromOptions(options)).toEqual(['platform:tools', 'type:utils']);
    });

    it('omits the domain tag for tools projects even when a domain is provided', () => {
      const options: NxProjectOptions = {
        name: 'github',
        type: 'plugin',
        platform: 'tools',
        domain: 'atlas'
      };

      expect(projectTagsFromOptions(options)).toEqual(['platform:tools', 'type:plugin']);
    });

    it('does not repeat a tag that the options also list explicitly', () => {
      const options: NxProjectOptions = {
        name: 'github',
        type: 'utils',
        platform: 'tools',
        tags: 'platform:tools,custom:one'
      };

      expect(projectTagsFromOptions(options)).toEqual([
        'custom:one',
        'platform:tools',
        'type:utils'
      ]);
    });
  });
});
