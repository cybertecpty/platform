import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration, logger, readJson, readProjectConfiguration } from '@nx/devkit';
import { vi } from 'vitest';
import { typesLibGenerator } from '../types-lib/generator';
import { dotnetLibGenerator } from './generator';
import type { DotnetLibGeneratorOptions } from './schema';

vi.mock('../types-lib/generator', () => ({ typesLibGenerator: vi.fn() }));

describe('dotnetLibGenerator', () => {
  let tree: Tree;
  let runCommand: ReturnType<typeof vi.spyOn>;

  const run = (options: Partial<DotnetLibGeneratorOptions> = {}) =>
    dotnetLibGenerator(tree, {
      domain: 'gaming-collection',
      type: 'api',
      skipFormat: true,
      ...options
    });

  beforeEach(() => {
    vi.mocked(typesLibGenerator)
      .mockReset()
      .mockResolvedValue(() => undefined);
    tree = createWorkspaceTreeFixture();
    runCommand = vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('name and path derivation', () => {
    it('places the project under libs/<domain>/<type> with a kebab-case name', async () => {
      await run();

      expect(readProjectConfiguration(tree, 'gaming-collection-api').root).toBe(
        'libs/gaming-collection/api'
      );
    });

    it('includes a group in the name and path', async () => {
      await run({ type: 'services', group: 'pricing' });

      expect(readProjectConfiguration(tree, 'gaming-collection-pricing-services').root).toBe(
        'libs/gaming-collection/pricing/services'
      );
    });

    it('scaffolds a utils library', async () => {
      await run({ domain: 'billing', type: 'utils' });

      const config = readProjectConfiguration(tree, 'billing-utils');
      expect(config.root).toBe('libs/billing/utils');
      expect(config.tags).toContain('type:utils');
      expect(tree.exists('libs/billing/utils/BillingUtils.csproj')).toBe(true);
    });

    it('joins a subdomain into the name, path and domain tag', async () => {
      await run({ domain: 'billing/checkout', type: 'infra' });

      const project = readProjectConfiguration(tree, 'billing-checkout-infra');

      expect(project.root).toBe('libs/billing/checkout/infra');
      expect(project.tags).toContain('domain:billing-checkout');
    });

    it('names the .csproj in PascalCase beside the project.json', async () => {
      await run();

      expect(tree.exists('libs/gaming-collection/api/GamingCollectionApi.csproj')).toBe(true);
      expect(tree.exists('libs/gaming-collection/api/project.json')).toBe(true);
    });
  });

  describe('an app-owned library', () => {
    const addApp = (name: string, platform: string) =>
      addProjectConfiguration(tree, name, {
        root: `apps/${name}/api`,
        tags: [`platform:${platform}`, 'type:app', `domain:${name}`]
      });

    it('is placed under its app and tagged with it', async () => {
      addApp('gamers-source', 'backend');

      await run({ app: 'gamers-source', type: 'services' });

      const config = readProjectConfiguration(tree, 'gaming-collection-services');
      expect(config.root).toBe('apps/gamers-source/gaming-collection/services');
      expect(config.tags).toContain('app:gamers-source');
      expect(
        tree.exists('apps/gamers-source/gaming-collection/services/GamingCollectionServices.csproj')
      ).toBe(true);
    });

    it('rejects an app that is not in the workspace', async () => {
      await expect(run({ app: 'missing-app' })).rejects.toThrow('is not a project');
    });

    it('accepts an app folder that holds a frontend core and a backend api project', async () => {
      addApp('gamers-source', 'backend');
      addProjectConfiguration(tree, 'gamers-source-core', {
        root: 'apps/gamers-source/core',
        tags: ['platform:frontend', 'type:app', 'app:gamers-source']
      });

      await run({ app: 'gamers-source', type: 'services' });

      const config = readProjectConfiguration(tree, 'gaming-collection-services');
      expect(config.root).toBe('apps/gamers-source/gaming-collection/services');
      expect(config.tags).toContain('app:gamers-source');
    });

    it('rejects an app on another platform', async () => {
      addApp('web-shop', 'frontend');

      await expect(run({ app: 'web-shop' })).rejects.toThrow('cannot belong to');
    });

    it('rejects the shared domain', async () => {
      addApp('gamers-source', 'backend');

      await expect(run({ app: 'gamers-source', domain: 'shared' })).rejects.toThrow('shared');
    });
  });

  describe('project.json', () => {
    it('carries the explicit kebab-case name and the derived tags', async () => {
      await run();

      expect(readJson(tree, 'libs/gaming-collection/api/project.json')).toMatchObject({
        name: 'gaming-collection-api',
        tags: ['app:any', 'domain:gaming-collection', 'platform:backend', 'type:api']
      });
    });
  });

  describe('.csproj', () => {
    it('references ASP.NET Core only for an api library', async () => {
      await run();
      await run({ type: 'services' });

      expect(tree.read('libs/gaming-collection/api/GamingCollectionApi.csproj', 'utf-8')).toContain(
        'Microsoft.AspNetCore.App'
      );
      expect(
        tree.read('libs/gaming-collection/services/GamingCollectionServices.csproj', 'utf-8')
      ).not.toContain('Microsoft.AspNetCore.App');
    });

    it('leaves the target framework and the tests exclusion to Directory.Build.props', async () => {
      await run();

      const csproj = tree.read('libs/gaming-collection/api/GamingCollectionApi.csproj', 'utf-8');

      expect(csproj).not.toContain('TargetFramework');
      expect(csproj).not.toContain('tests');
    });
  });

  describe('an api library', () => {
    const endpoints = 'libs/gaming-collection/api/Endpoints/GamingCollectionEndpoints.cs';

    const addTypesLib = (targets?: Record<string, object>) =>
      addProjectConfiguration(tree, 'gaming-collection-types', {
        root: 'libs/gaming-collection/types',
        tags: ['domain:gaming-collection', 'platform:shared', 'type:types'],
        implicitDependencies: ['gaming-collection-api'],
        targets
      });

    const addHost = () => {
      addProjectConfiguration(tree, 'shop-api', {
        root: 'apps/shop/api',
        tags: ['platform:backend', 'type:app']
      });
      tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
    };

    it("names its domain's document and groups its endpoints under it", async () => {
      await run();

      const source = tree.read(endpoints, 'utf-8');
      expect(source).toContain('DocumentName = "gaming-collection";');
      expect(source).toContain('.WithGroupName(DocumentName)');
      expect(source).toContain('MapGamingCollectionEndpoints(this IEndpointRouteBuilder');
    });

    it('references a new api lib from the host and creates the types lib of its domain', async () => {
      addHost();

      const callback = await run({ host: 'shop-api' });
      await callback();

      expect(runCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          args: [
            'add',
            'apps/shop/api/ShopApi.csproj',
            'reference',
            'libs/gaming-collection/api/GamingCollectionApi.csproj'
          ]
        })
      );

      expect(typesLibGenerator).toHaveBeenCalledWith(tree, {
        app: undefined,
        domain: 'gaming-collection',
        host: 'shop-api',
        skipFormat: true
      });
    });

    it('leaves other library types alone', async () => {
      await run({ type: 'services' });

      expect(typesLibGenerator).not.toHaveBeenCalled();
      expect(tree.exists('libs/gaming-collection/services/Endpoints')).toBe(false);
    });

    it('creates the types lib for an app with no frontend project', async () => {
      addProjectConfiguration(tree, 'cli-api', {
        root: 'apps/cli/api',
        tags: ['platform:backend', 'type:app', 'app:cli']
      });

      tree.write('apps/cli/api/CliApi.csproj', '<Project />');

      await run({ app: 'cli' });

      expect(typesLibGenerator).toHaveBeenCalledWith(tree, expect.objectContaining({ app: 'cli' }));
    });

    it('says how to finish when there is no host to choose', async () => {
      const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run();
      await callback();

      expect(typesLibGenerator).not.toHaveBeenCalled();
      expect(runCommand).not.toHaveBeenCalledWith(
        expect.objectContaining({ args: expect.arrayContaining(['reference']) })
      );
      expect(info).toHaveBeenCalledWith(
        expect.stringContaining('types-lib --domain=gaming-collection --host={project}')
      );
    });

    it('references the api lib from the host even when the types lib is skipped', async () => {
      addHost();
      addProjectConfiguration(tree, 'gaming-collection-types', {
        root: 'apps/blog/gaming-collection/types',
        tags: ['app:blog', 'domain:gaming-collection', 'platform:shared', 'type:types']
      });
      vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run({ host: 'shop-api' });
      await callback();

      expect(runCommand).toHaveBeenCalledWith(
        expect.objectContaining({ args: expect.arrayContaining(['reference']) })
      );
    });

    it('skips the types lib, saying why, when its name is taken', async () => {
      addProjectConfiguration(tree, 'gaming-collection-types', {
        root: 'apps/shop/gaming-collection/types',
        tags: ['app:shop', 'domain:gaming-collection', 'platform:shared', 'type:types']
      });
      const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run();
      await callback();

      expect(typesLibGenerator).not.toHaveBeenCalled();
      expect(info).toHaveBeenCalledWith(expect.stringContaining('already exists'));
    });

    it('says when `--host` is not the host the types lib already has', async () => {
      addHost();
      addTypesLib({ 'dto-types': { dependsOn: ['shop-api:build'] } });
      const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run({ group: 'wishlist', host: 'other-api' });
      await callback();

      expect(info).toHaveBeenCalledWith(expect.stringContaining('`--host=other-api` was ignored'));
    });

    it('connects a further api lib to the existing types lib and its host', async () => {
      addHost();
      addTypesLib({ 'dto-types': { dependsOn: ['shop-api:build'] } });
      const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run({ group: 'wishlist' });
      await callback();

      expect(typesLibGenerator).not.toHaveBeenCalled();
      expect(
        readProjectConfiguration(tree, 'gaming-collection-types').implicitDependencies
      ).toEqual(['gaming-collection-api', 'gaming-collection-wishlist-api']);
      expect(runCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          args: [
            'add',
            'apps/shop/api/ShopApi.csproj',
            'reference',
            'libs/gaming-collection/wishlist/api/GamingCollectionWishlistApi.csproj'
          ]
        })
      );
      expect(info).toHaveBeenCalledWith(
        expect.stringContaining('app.MapGamingCollectionWishlistEndpoints();')
      );
      expect(info).not.toHaveBeenCalledWith(expect.stringContaining('AddOpenApi'));
    });

    it('prints the host steps for a types lib with no `dto-types` target', async () => {
      addTypesLib();
      const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

      const callback = await run({ group: 'wishlist' });
      await callback();

      expect(info).toHaveBeenCalledWith(expect.stringContaining('has no `dto-types` target'));
    });
  });

  describe('formatting', () => {
    it('formats the written files unless skipFormat is set', async () => {
      await run({ skipFormat: false });

      expect(tree.exists('libs/gaming-collection/api/GamingCollectionApi.csproj')).toBe(true);
      expect(tree.exists('libs/gaming-collection/api/project.json')).toBe(true);
    });
  });

  describe('validation', () => {
    it('rejects a malformed domain', async () => {
      await expect(run({ domain: 'Gaming Collection' })).rejects.toThrow();
    });
  });

  describe('an existing project', () => {
    it('refuses to overwrite it and changes nothing', async () => {
      await run();
      const before = tree.read('libs/gaming-collection/api/project.json', 'utf-8');
      const changes = tree.listChanges().length;

      await expect(run()).rejects.toThrow('already exists');

      expect(tree.read('libs/gaming-collection/api/project.json', 'utf-8')).toBe(before);
      expect(tree.listChanges()).toHaveLength(changes);
    });
  });

  describe('solution registration', () => {
    it('adds the project to the root solution after the files are written', async () => {
      const callback = await run();

      expect(runCommand).not.toHaveBeenCalled();

      await callback();

      expect(runCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          command: 'dotnet',
          args: [
            'sln',
            'Platform.slnx',
            'add',
            'libs/gaming-collection/api/GamingCollectionApi.csproj',
            '--solution-folder',
            'libs/gaming-collection/api'
          ]
        })
      );
    });

    it('fails when the .NET CLI cannot add the project', async () => {
      runCommand.mockResolvedValue({ success: false });
      const callback = await run();

      await expect(callback()).rejects.toThrow('could not be added to Platform.slnx');
    });
  });
});
