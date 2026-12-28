import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration } from '@nx/devkit';
import { prompt } from 'enquirer';
import { vi } from 'vitest';
import { chooseHost, findBackendHosts, NO_HOST } from './choose-host';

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
      expect.objectContaining({ choices: ['shop-admin-api', 'shop-api', NO_HOST] })
    );
  });

  it('asks for a shared lib even with one host, and accepts "none yet"', async () => {
    addHost('shop-api', 'shop');
    vi.mocked(prompt).mockResolvedValue({ host: NO_HOST });

    await expect(chooseHost(tree, {})).resolves.toBeUndefined();
    expect(prompt).toHaveBeenCalled();
  });

  it('chooses none, without asking, in a non-interactive run', async () => {
    addHost('shop-api', 'shop');
    setInteractive(false);

    await expect(chooseHost(tree, {})).resolves.toBeUndefined();
    expect(prompt).not.toHaveBeenCalled();
  });

  it('chooses none when there is no backend app', async () => {
    await expect(chooseHost(tree, {})).resolves.toBeUndefined();
    expect(prompt).not.toHaveBeenCalled();
  });
});
