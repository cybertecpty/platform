import { jsLibGenerator } from '@cybertecpty/js-plugin';
import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration, readJson, readProjectConfiguration } from '@nx/devkit';
import { vi } from 'vitest';
import { dotnetLibGenerator } from './generator';
import type { DotnetLibGeneratorOptions } from './schema';

vi.mock('@cybertecpty/js-plugin', () => ({ jsLibGenerator: vi.fn() }));

describe('dotnetLibGenerator', () => {
  let tree: Tree;
  let runCommand: ReturnType<typeof vi.spyOn>;
  const installTask = vi.fn();
  const hostEndpoints = '// dotnet-lib: documents\n// dotnet-lib: endpoints\n';

  const run = (options: Partial<DotnetLibGeneratorOptions> = {}) =>
    dotnetLibGenerator(tree, {
      domain: 'gaming-collection',
      type: 'api',
      host: 'shop-api',
      skipFormat: true,
      ...options
    });

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    addProjectConfiguration(tree, 'shop-api', {
      root: 'apps/shop/api',
      tags: ['platform:backend', 'type:app', 'app:shop']
    });
    tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
    tree.write('apps/shop/api/ShopEndpoints.cs', hostEndpoints);
    runCommand = vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: true });
    installTask.mockReset();
    // Stands in for `ts-lib`, adding only the project that `dto-types` then configures.
    vi.mocked(jsLibGenerator)
      .mockReset()
      .mockImplementation((host, options) => {
        const projectOptions = options as Parameters<typeof nxUtils.projectNameFromOpts>[0];
        const name = nxUtils.projectNameFromOpts(projectOptions);

        addProjectConfiguration(host, name, {
          root: nxUtils.projectDirFromOpts(projectOptions),
          tags: [...nxUtils.projectTagsFromOptions(projectOptions)]
        });

        return Promise.resolve(installTask);
      });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('name and path derivation', () => {
    it('places the project under libs/<domain>/<type> with a kebab-case name', async () => {
      await run();

      expect(readProjectConfiguration(tree, 'gaming-collection-api').root).toBe(
        'libs/gaming-collection/api'
      );
    });

    it('includes a group in the name and path', async () => {
      await run({ domain: 'shared', type: 'services', group: 'pricing' });

      expect(readProjectConfiguration(tree, 'pricing-services').root).toBe(
        'libs/shared/pricing/services'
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
      vi.spyOn(nxUtils, 'assertSubdomainHasConstraint').mockReturnValueOnce();
      await run({ domain: 'billing/checkout', type: 'infra' });

      const project = readProjectConfiguration(tree, 'billing-checkout-infra');

      expect(project.root).toBe('libs/billing/checkout/infra');
      expect(project.tags).toContain('domain:billing/checkout');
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
    // The schema declares no `tags` option, but Nx passes it through.
    it('rejects a derived tag key in `tags` before writing anything', async () => {
      const options = { type: 'services' as const, tags: 'domain:shared' };

      await expect(run(options)).rejects.toThrow('`--tags` cannot set `domain:shared`');
      expect(tree.exists('libs/gaming-collection/services/project.json')).toBe(false);
    });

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
    const typesLib = () => readProjectConfiguration(tree, 'gaming-collection-types');

    const referenceArgs = (csproj: string) =>
      expect.objectContaining({
        args: ['add', 'apps/shop/api/ShopApi.csproj', 'reference', csproj]
      });

    it("names its domain's document and groups its endpoints under it", async () => {
      await run();

      const source = tree.read(endpoints, 'utf-8');
      expect(source).toContain('DocumentName = "gaming-collection";');
      expect(source).toContain('.WithGroupName(DocumentName)');
      expect(source).toContain('MapGamingCollectionEndpoints(this IEndpointRouteBuilder');
    });

    it("registers its document and maps its endpoints in the host's endpoints file", async () => {
      await run();

      const source = tree.read('apps/shop/api/ShopEndpoints.cs', 'utf-8');
      expect(source).toContain('services.AddOpenApi("gaming-collection");');
      expect(source).toContain('routes.MapGamingCollectionEndpoints();');
      expect(source).toContain('using GamingCollectionApi;');
    });

    it('is referenced from the host once the files are written', async () => {
      const callback = await run();

      expect(runCommand).not.toHaveBeenCalled();

      await callback();

      expect(runCommand).toHaveBeenCalledWith(
        referenceArgs('libs/gaming-collection/api/GamingCollectionApi.csproj')
      );
    });

    it('creates the types lib of a domain that has none', async () => {
      await run();

      expect(jsLibGenerator).toHaveBeenCalledWith(tree, {
        app: undefined,
        domain: 'gaming-collection',
        importPath: expect.stringMatching(/\/gaming-collection-types$/),
        platform: 'shared',
        skipFormat: true,
        type: 'types'
      });
    });

    it('configures the new types lib before the files are written', async () => {
      await run();

      expect(typesLib().targets?.['dto-types']?.dependsOn).toEqual(['shop-api:build']);
      expect(typesLib().implicitDependencies).toEqual(['gaming-collection-api']);
      expect(tree.read('libs/gaming-collection/types/src/index.ts', 'utf-8')).toContain(
        "export type * from './lib/generated/gaming-collection';"
      );
    });

    it("writes the types lib's README with the domain's name and the host", async () => {
      vi.spyOn(nxUtils, 'assertSubdomainHasConstraint').mockReturnValueOnce();
      await run({ domain: 'billing/checkout' });

      const readme = tree.read('libs/billing/checkout/types/README.md', 'utf-8');
      expect(readme).toContain('`billing-checkout` OpenAPI document of `shop-api`');
    });

    it('installs the types lib after adding the project and before referencing it', async () => {
      const calls: string[] = [];
      runCommand.mockImplementation(({ args }: { args: string[] }) => {
        calls.push(args.includes('reference') ? 'reference' : 'solution');

        return Promise.resolve({ success: true });
      });
      installTask.mockImplementation(() => {
        calls.push('install');
      });

      const callback = await run();
      await callback();

      expect(calls).toEqual(['solution', 'install', 'reference']);
    });

    const addTypesLib = (name: string, root: string, tags: string[]) =>
      addProjectConfiguration(tree, name, {
        root,
        tags: ['platform:shared', 'type:types', ...tags]
      });

    it("refuses another app's types lib of the same domain", async () => {
      addTypesLib('gaming-collection-types', 'apps/blog/gaming-collection/types', [
        'app:blog',
        'domain:gaming-collection'
      ]);

      await expect(run()).rejects.toThrow('belongs to `blog`');
    });

    it("reuses the types lib that the api lib's app owns", async () => {
      addProjectConfiguration(tree, 'cli-api', {
        root: 'apps/cli/api',
        tags: ['platform:backend', 'type:app', 'app:cli']
      });
      tree.write('apps/cli/api/CliApi.csproj', '<Project />');
      tree.write('apps/cli/api/CliEndpoints.cs', hostEndpoints);
      addTypesLib('gaming-collection-types', 'apps/cli/gaming-collection/types', [
        'app:cli',
        'domain:gaming-collection'
      ]);

      await run({ app: 'cli', host: undefined });

      expect(jsLibGenerator).not.toHaveBeenCalled();
      expect(typesLib().targets?.['dto-types']?.dependsOn).toEqual(['cli-api:build']);
    });

    it("leaves the `shared` domain's hand-written types lib alone", async () => {
      addTypesLib('types', 'libs/shared/types', ['domain:shared']);

      await run({ domain: 'shared' });

      expect(jsLibGenerator).not.toHaveBeenCalled();
      expect(readProjectConfiguration(tree, 'types').targets).toBeUndefined();
    });

    it("puts the types lib of an app's api lib under that app", async () => {
      addProjectConfiguration(tree, 'cli-api', {
        root: 'apps/cli/api',
        tags: ['platform:backend', 'type:app', 'app:cli']
      });
      tree.write('apps/cli/api/CliApi.csproj', '<Project />');
      tree.write('apps/cli/api/CliEndpoints.cs', hostEndpoints);

      await run({ app: 'cli', host: undefined });

      expect(typesLib().root).toBe('apps/cli/gaming-collection/types');
      expect(typesLib().targets?.['dto-types']?.dependsOn).toEqual(['cli-api:build']);
    });

    it('takes the only backend app as the host', async () => {
      await run({ host: undefined });

      expect(typesLib().targets?.['dto-types']?.dependsOn).toEqual(['shop-api:build']);
    });

    it('asks for `--host` when it cannot choose among several', async () => {
      addProjectConfiguration(tree, 'blog-api', {
        root: 'apps/blog/api',
        tags: ['platform:backend', 'type:app']
      });
      vi.stubEnv('NX_INTERACTIVE', 'false');

      await expect(run({ host: undefined })).rejects.toThrow('Pass `--host`');
      expect(jsLibGenerator).not.toHaveBeenCalled();
    });

    it('rejects a `host` that is not a backend app', async () => {
      await expect(run({ host: 'missing-api' })).rejects.toThrow('`host` "missing-api"');
    });

    it('leaves other library types without a host or a types lib', async () => {
      await run({ type: 'services', host: undefined });

      expect(jsLibGenerator).not.toHaveBeenCalled();
      expect(tree.exists('libs/gaming-collection/services/Endpoints')).toBe(false);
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
    it('rejects a subdomain with no boundary row and writes nothing', async () => {
      const changes = tree.listChanges().length;

      await expect(run({ domain: 'billing/checkout' })).rejects.toThrow(
        'has no `domain:billing/checkout` boundary row'
      );
      expect(tree.listChanges()).toHaveLength(changes);
    });

    it('rejects a `group` in a product domain and writes nothing', async () => {
      const changes = tree.listChanges().length;

      await expect(run({ group: 'wishlist' })).rejects.toThrow(
        '`--group` is only allowed in the `shared` domain'
      );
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
