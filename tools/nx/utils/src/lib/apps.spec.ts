import { addProjectConfiguration } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import {
  appRoot,
  appTag,
  assertAppCanOwnLib,
  assertProjectIsBackendApp,
  assertValidAppOption,
  doesProjectBelongToApp,
  getAppProjects,
  getOwningApp
} from './apps';

describe('assertAppCanOwnLib', () => {
  function createAppTreeFixture() {
    const tree = createTreeWithEmptyWorkspace();

    addProjectConfiguration(tree, 'cybertec-io', {
      root: 'apps/cybertec-io',
      tags: ['domain:cybertec-io', 'platform:frontend', 'type:app']
    });
    addProjectConfiguration(tree, 'billing-ui', {
      root: 'libs/billing/ui',
      tags: ['domain:billing', 'platform:frontend', 'type:ui']
    });
    addProjectConfiguration(tree, 'gamers-source-core', {
      root: 'apps/gamers-source/core',
      tags: ['app:gamers-source', 'platform:frontend', 'type:app']
    });
    addProjectConfiguration(tree, 'gamers-source-api', {
      root: 'apps/gamers-source/api',
      tags: ['app:gamers-source', 'platform:backend', 'type:app']
    });
    addProjectConfiguration(tree, 'gamers-source-billing', {
      root: 'apps/gamers-source/billing/ui',
      tags: ['app:gamers-source', 'domain:billing', 'platform:frontend', 'type:ui']
    });
    addProjectConfiguration(tree, 'owned-only-ui', {
      root: 'apps/owned-only/billing/ui',
      tags: ['app:owned-only', 'domain:billing', 'platform:frontend', 'type:ui']
    });

    return tree;
  }

  it('does nothing when the project names no app', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).not.toThrow();
  });

  it('accepts a lib of the same platform as its app', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app: 'cybertec-io',
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).not.toThrow();
  });

  it('accepts a lib under an app whose project sits at the folder root, and not under a sibling prefix', () => {
    const tree = createAppTreeFixture();
    addProjectConfiguration(tree, 'cli-tool', {
      root: 'apps/cli-tool',
      tags: ['domain:cli-tool', 'platform:backend', 'type:app']
    });
    const options = { domain: 'billing', platform: 'backend', type: 'services' } as const;

    expect(() => assertAppCanOwnLib(tree, { ...options, app: 'cli-tool' })).not.toThrow();
    expect(() => assertAppCanOwnLib(tree, { ...options, app: 'cli' })).toThrow(
      '`app` "cli" is not a project in this workspace.'
    );
  });

  it('accepts a `platform:shared` lib, which every app can use', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app: 'cybertec-io',
        domain: 'billing',
        platform: 'shared',
        type: 'types'
      })
    ).not.toThrow();
  });

  it('rejects `app` with the `shared` domain before looking the app up', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app: 'missing',
        domain: 'shared',
        platform: 'frontend',
        type: 'ui'
      })
    ).toThrow('`app` cannot be set for the `shared` domain');
  });

  it('throws when the app does not exist', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app: 'missing',
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).toThrow('`app` "missing" is not a project in this workspace.');
  });

  it.each([
    ['a project name that is not an app folder', 'billing-ui'],
    ['a folder that holds no `type:app` project', 'owned-only'],
    ['the name of a project under an app folder', 'gamers-source-api']
  ])('throws for %s', (_label, app) => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app,
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).toThrow(`\`app\` "${app}" is not a project in this workspace.`);
  });

  it.each(['frontend', 'backend'] as const)(
    'accepts a `platform:%s` lib under an app folder that holds both core and api projects',
    platform => {
      expect(() =>
        assertAppCanOwnLib(createAppTreeFixture(), {
          app: 'gamers-source',
          domain: 'billing',
          platform,
          type: platform === 'backend' ? 'services' : 'ui'
        })
      ).not.toThrow();
    }
  );

  it('throws when the lib and its app are on different platforms', () => {
    expect(() =>
      assertAppCanOwnLib(createAppTreeFixture(), {
        app: 'cybertec-io',
        domain: 'billing',
        platform: 'backend',
        type: 'types'
      })
    ).toThrow(
      'A `platform:backend` lib cannot belong to `cybertec-io`, a `platform:frontend` app.'
    );
  });
});

describe('assertValidAppOption', () => {
  it('accepts a project with no `app`', () => {
    expect(() =>
      assertValidAppOption({ domain: 'billing', platform: 'frontend', type: 'ui' })
    ).not.toThrow();
  });

  it('accepts a frontend lib of a product domain owned by an app', () => {
    expect(() =>
      assertValidAppOption({
        app: 'cybertec-io',
        domain: 'billing/checkout',
        platform: 'frontend',
        type: 'ui'
      })
    ).not.toThrow();
  });

  it('accepts `app` on an app project', () => {
    expect(() =>
      assertValidAppOption({
        app: 'vault',
        name: 'vault-admin',
        platform: 'frontend',
        type: 'app'
      })
    ).not.toThrow();
  });

  it('rejects `app` with a `domain` on an app project', () => {
    expect(() =>
      assertValidAppOption({
        app: 'vault',
        domain: 'billing',
        name: 'vault',
        platform: 'frontend',
        type: 'app'
      })
    ).toThrow('takes no `--domain`');
  });

  it('rejects `app` on a tools project', () => {
    expect(() =>
      assertValidAppOption({ app: 'vault', group: 'git', platform: 'tools', type: 'utils' })
    ).toThrow('`app` cannot be set for a `platform:tools` project.');
  });

  it.each<'app' | 'ui'>(['app', 'ui'])('rejects the reserved `app: any` on a %s project', type => {
    expect(() => assertValidAppOption({ app: 'any', platform: 'frontend', type })).toThrow(
      '`app` cannot be `any`'
    );
  });

  it('rejects `app` with the `shared` domain', () => {
    expect(() =>
      assertValidAppOption({ app: 'vault', domain: 'shared', platform: 'frontend', type: 'ui' })
    ).toThrow('`app` cannot be set for the `shared` domain');
  });

  it('rejects `app` with no domain, which defaults to `shared`', () => {
    expect(() =>
      assertValidAppOption({ app: 'vault', group: 'forms', platform: 'frontend', type: 'ui' })
    ).toThrow('`app` cannot be set for the `shared` domain');
  });

  it('rejects a malformed app name', () => {
    expect(() =>
      assertValidAppOption({
        app: 'Vault/Admin',
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).toThrow('`app` segment "Vault/Admin" must be lowercase alphanumeric words');
  });
});

describe('appRoot', () => {
  it("returns the app's folder under `apps`", () => {
    expect(appRoot('shop')).toBe('apps/shop');
  });
});

describe('appTag', () => {
  it('returns the `app:` tag', () => {
    expect(appTag('shop')).toBe('app:shop');
  });
});

describe('doesProjectBelongToApp', () => {
  it.each([
    { tags: ['app:shop'], expected: true },
    { tags: ['app:blog'], expected: false },
    { tags: ['app:any'], expected: false },
    { tags: undefined, expected: false }
  ])('returns $expected for the tags $tags', ({ tags, expected }) => {
    expect(doesProjectBelongToApp({ root: 'libs/x', tags }, 'shop')).toBe(expected);
  });
});

describe('app project lookups', () => {
  function createAppTreeFixture() {
    const tree = createTreeWithEmptyWorkspace();

    for (const [name, root, type] of [
      ['shop', 'apps/shop', 'app'],
      ['shop-api', 'apps/shop/api', 'app'],
      ['shop-billing-ui', 'apps/shop/billing/ui', 'ui'],
      ['shop-admin', 'apps/shop-admin', 'app']
    ]) {
      addProjectConfiguration(tree, name, { root, tags: [`type:${type}`] });
    }

    return tree;
  }

  it('returns every app project in the workspace, without libs', () => {
    const names = getAppProjects(createAppTreeFixture()).map(({ name }) => name);

    expect(names.sort()).toEqual(['shop', 'shop-admin', 'shop-api']);
  });

  it('returns the app projects at and under the folder, without libs or sibling folders', () => {
    const names = getAppProjects(createAppTreeFixture(), 'shop').map(({ name }) => name);

    expect(names.sort()).toEqual(['shop', 'shop-api']);
  });

  it('returns nothing for a folder without projects', () => {
    expect(getAppProjects(createAppTreeFixture(), 'missing')).toEqual([]);
  });
});

describe('getOwningApp', () => {
  it('returns the app named by the app tag', () => {
    expect(getOwningApp(['type:ui', 'app:shop'])).toBe('shop');
  });

  it.each([{ tags: ['app:any'] }, { tags: ['type:ui'] }, { tags: [] }])(
    'returns nothing for the tags $tags',
    ({ tags }) => {
      expect(getOwningApp(tags)).toBeUndefined();
    }
  );
});

describe('assertProjectIsBackendApp', () => {
  const project = (tags: string[]) => ({ name: 'shop-api', root: 'apps/shop/api', tags });

  it('accepts a backend app', () => {
    expect(() =>
      assertProjectIsBackendApp(project(['type:app', 'platform:backend']))
    ).not.toThrow();
  });

  it.each([
    ['a backend library', ['type:api', 'platform:backend']],
    ['a frontend app', ['type:app', 'platform:frontend']],
    ['an untagged project', []]
  ])('rejects %s', (_case, tags) => {
    expect(() => assertProjectIsBackendApp(project(tags))).toThrow();
  });
});
