import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration, readJson, readProjectConfiguration } from '@nx/devkit';
import { vi } from 'vitest';
import { dotnetLibGenerator } from './generator';
import type { DotnetLibGeneratorOptions } from './schema';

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

  describe('formatting', () => {
    it('formats the written files unless skipFormat is set', async () => {
      await run({ skipFormat: false });

      expect(tree.exists('libs/gaming-collection/api/GamingCollectionApi.csproj')).toBe(true);
      expect(tree.exists('libs/gaming-collection/api/project.json')).toBe(true);
    });
  });

  describe('validation', () => {
    it.each(['app', 'ui', 'types', 'testing'])('rejects the type %s', async type => {
      await expect(run({ type: type as DotnetLibGeneratorOptions['type'] })).rejects.toThrow(
        '`type` must be one of'
      );
    });

    it('rejects a missing domain before writing anything', async () => {
      const changes = tree.listChanges().length;

      await expect(run({ domain: undefined })).rejects.toThrow('`domain` must be provided');

      expect(tree.listChanges()).toHaveLength(changes);
    });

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
