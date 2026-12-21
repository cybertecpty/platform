import { addProjectConfiguration } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { assertOwningApp } from './assert-owning-app';

describe('assertOwningApp', () => {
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
      tags: ['domain:gamers-source', 'platform:frontend', 'type:app']
    });
    addProjectConfiguration(tree, 'gamers-source-api', {
      root: 'apps/gamers-source/api',
      tags: ['domain:gamers-source', 'platform:backend', 'type:app']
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
      assertOwningApp(createAppTreeFixture(), {
        domain: 'billing',
        platform: 'frontend',
        type: 'ui'
      })
    ).not.toThrow();
  });

  it('accepts a lib of the same platform as its app', () => {
    expect(() =>
      assertOwningApp(createAppTreeFixture(), {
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

    expect(() => assertOwningApp(tree, { ...options, app: 'cli-tool' })).not.toThrow();
    expect(() => assertOwningApp(tree, { ...options, app: 'cli' })).toThrow(
      '`app` "cli" is not a project in this workspace.'
    );
  });

  it('accepts a `platform:shared` lib, which every app can use', () => {
    expect(() =>
      assertOwningApp(createAppTreeFixture(), {
        app: 'cybertec-io',
        domain: 'billing',
        platform: 'shared',
        type: 'types'
      })
    ).not.toThrow();
  });

  it('rejects `app` with the `shared` domain before looking the app up', () => {
    expect(() =>
      assertOwningApp(createAppTreeFixture(), {
        app: 'missing',
        domain: 'shared',
        platform: 'frontend',
        type: 'ui'
      })
    ).toThrow('`app` cannot be set for the `shared` domain');
  });

  it('throws when the app does not exist', () => {
    expect(() =>
      assertOwningApp(createAppTreeFixture(), {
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
      assertOwningApp(createAppTreeFixture(), {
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
        assertOwningApp(createAppTreeFixture(), {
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
      assertOwningApp(createAppTreeFixture(), {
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
