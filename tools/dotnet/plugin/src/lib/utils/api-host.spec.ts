import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration } from '@nx/devkit';
import { prompt } from 'enquirer';
import { vi } from 'vitest';
import { addToHostEndpoints, chooseHost, findBackendHosts } from './api-host';

vi.mock('enquirer', () => ({ prompt: vi.fn() }));

describe('findBackendHosts', () => {
  let tree: Tree;

  const add = (name: string, root: string, tags: string[]) =>
    addProjectConfiguration(tree, name, { root, tags });

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    add('shop-api', 'apps/shop/api', ['type:app', 'platform:backend', 'app:shop']);
    add('blog-api', 'apps/blog/api', ['type:app', 'platform:backend', 'app:blog']);
    add('shop-core', 'apps/shop/core', ['type:app', 'platform:frontend', 'app:shop']);
  });

  it('lists every backend app without `app`', () => {
    expect(findBackendHosts(tree)).toEqual(['blog-api', 'shop-api']);
  });

  it("lists only the app's backend projects with `app`", () => {
    expect(findBackendHosts(tree, 'shop')).toEqual(['shop-api']);
  });
});

describe('chooseHost', () => {
  let tree: Tree;
  const isTTY = process.stdout.isTTY;

  const addHost = (name: string, app: string) =>
    addProjectConfiguration(tree, name, {
      root: `apps/${app}/${name}`,
      tags: ['type:app', 'platform:backend', `app:${app}`]
    });

  const setInteractive = (interactive: boolean) => {
    vi.stubEnv('NX_INTERACTIVE', `${interactive}`);
    vi.stubEnv('CI', '');
    process.stdout.isTTY = interactive;
  };

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    vi.mocked(prompt).mockReset();
    setInteractive(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    process.stdout.isTTY = isTTY;
  });

  it('returns the named host', async () => {
    addHost('shop-api', 'shop');

    await expect(chooseHost(tree, { host: 'shop-api' })).resolves.toBe('shop-api');
  });

  it('rejects a named host that is not a backend app of the owning app', async () => {
    addHost('blog-api', 'blog');

    await expect(chooseHost(tree, { app: 'shop', host: 'blog-api' })).rejects.toThrow(
      '`host` "blog-api"'
    );
  });

  it("takes an app's only host without asking", async () => {
    addHost('shop-api', 'shop');

    await expect(chooseHost(tree, { app: 'shop' })).resolves.toBe('shop-api');
    expect(prompt).not.toHaveBeenCalled();
  });

  it("asks among an app's several hosts", async () => {
    addHost('shop-api', 'shop');
    addHost('shop-admin-api', 'shop');
    vi.mocked(prompt).mockResolvedValue({ host: 'shop-admin-api' });

    await expect(chooseHost(tree, { app: 'shop' })).resolves.toBe('shop-admin-api');
    expect(prompt).toHaveBeenCalledWith(
      expect.objectContaining({ choices: ['shop-admin-api', 'shop-api'] })
    );
  });

  it('takes the only host of a shared lib without asking', async () => {
    addHost('shop-api', 'shop');

    await expect(chooseHost(tree, {})).resolves.toBe('shop-api');
    expect(prompt).not.toHaveBeenCalled();
  });

  it('asks for `--host` when a non-interactive run has several to choose from', async () => {
    addHost('shop-api', 'shop');
    addHost('blog-api', 'blog');
    setInteractive(false);

    await expect(chooseHost(tree, {})).rejects.toThrow(
      'Pass `--host` with one of: blog-api, shop-api.'
    );
    expect(prompt).not.toHaveBeenCalled();
  });

  it('throws when there is no backend app', async () => {
    await expect(chooseHost(tree, {})).rejects.toThrow('can host an `api` lib');
  });
});

describe('addToHostEndpoints', () => {
  const path = 'apps/shop/api/ShopEndpoints.cs';
  const source = [
    'internal static class ShopEndpoints',
    '{',
    '        // dotnet-lib: documents',
    '        // dotnet-lib: endpoints',
    '}',
    ''
  ].join('\n');
  let tree: Tree;

  const add = (namespace = 'BillingApi') =>
    addToHostEndpoints(tree, 'shop-api', namespace, 'billing');

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    addProjectConfiguration(tree, 'shop-api', {
      root: 'apps/shop/api',
      tags: ['type:app', 'platform:backend', 'app:shop']
    });
    tree.write(path, source);
  });

  it("adds the lib's lines above the markers, with its `using`", () => {
    add();

    expect(tree.read(path, 'utf-8')).toBe(
      [
        'using BillingApi;',
        'internal static class ShopEndpoints',
        '{',
        '        services.AddOpenApi("billing");',
        '        // dotnet-lib: documents',
        '        routes.MapBillingEndpoints();',
        '        // dotnet-lib: endpoints',
        '}',
        ''
      ].join('\n')
    );
  });

  it('repeats nothing when run again', () => {
    add();
    const first = tree.read(path, 'utf-8');

    add();

    expect(tree.read(path, 'utf-8')).toBe(first);
  });

  it('rejects a host with no `app:` tag', () => {
    addProjectConfiguration(tree, 'plain-api', { root: 'apps/plain', tags: ['type:app'] });

    expect(() => addToHostEndpoints(tree, 'plain-api', 'BillingApi', 'billing')).toThrow(
      'has no `app:` tag'
    );
  });

  it.each([
    ['the file', ''],
    ['the documents marker', '// dotnet-lib: endpoints'],
    ['the endpoints marker', '// dotnet-lib: documents']
  ])('rejects a host missing %s', (_case, content) => {
    if (content) {
      tree.write(path, content);
    } else {
      tree.delete(path);
    }

    expect(() => add()).toThrow('needs apps/shop/api/ShopEndpoints.cs');
  });

  it("rejects a lib whose endpoints class has the host's name", () => {
    expect(() => add('ShopApi')).toThrow('would clash');
  });
});
