import { createFakeLibraryGenerator, createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import {
  addProjectConfiguration,
  logger,
  readProjectConfiguration,
  updateProjectConfiguration,
  writeJson
} from '@nx/devkit';
import { vi } from 'vitest';
import { typesLibGenerator } from './generator';
import type { TypesLibGeneratorOptions } from './schema';

const { jsLibGenerator } = vi.hoisted(() => ({ jsLibGenerator: vi.fn() }));

vi.mock('@cybertecpty/js-plugin', () => ({ jsLibGenerator }));

describe('typesLibGenerator', () => {
  let tree: Tree;
  let runCommand: ReturnType<typeof vi.spyOn>;
  let info: ReturnType<typeof vi.spyOn>;

  const root = 'apps/shop/billing/types';

  const run = (options: Partial<TypesLibGeneratorOptions> = {}) =>
    typesLibGenerator(tree, { domain: 'billing', app: 'shop', skipFormat: true, ...options });

  const add = (name: string, projectRoot: string, tags: string[]) =>
    addProjectConfiguration(tree, name, { root: projectRoot, tags });

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    writeJson(tree, 'package.json', { name: '@acme/workspace' });
    add('shop-core', 'apps/shop/core', ['type:app', 'platform:frontend', 'app:shop']);
    add('shop-api', 'apps/shop/api', ['type:app', 'platform:backend', 'app:shop']);
    add('billing-api', 'apps/shop/billing/api', [
      'type:api',
      'platform:backend',
      'domain:billing',
      'app:shop'
    ]);
    add('dotnet-api-utils', 'libs/shared/dotnet/api/utils', ['type:utils']);
    tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
    tree.write('apps/shop/billing/api/BillingApi.csproj', '<Project />');

    const fake = createFakeLibraryGenerator();
    jsLibGenerator.mockReset().mockImplementation(async (host: Tree, options: { app?: string }) => {
      const directory = options.app ? root : 'libs/billing/types';
      host.write(`${directory}/src/lib/billing-types.ts`, '');
      host.write(`${directory}/src/lib/billing-types.spec.ts`, '');
      host.write(`${directory}/vitest.config.mts`, '');

      const task = await fake(host, { name: 'billing-types', directory });

      // The tags `ts-lib` writes, which `dto-types` reads the type and domain from.
      updateProjectConfiguration(host, 'billing-types', {
        ...readProjectConfiguration(host, 'billing-types'),
        tags: ['type:types', 'platform:shared', 'domain:billing']
      });

      return task;
    });
    runCommand = vi.spyOn(nxUtils, 'runCommand').mockResolvedValue({ success: true });
    info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates the lib with `ts-lib` as a shared types lib of the app', async () => {
    await run();

    expect(jsLibGenerator).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({
        app: 'shop',
        domain: 'billing',
        platform: 'shared',
        type: 'types',
        importPath: '@acme/billing-types'
      })
    );
  });

  it("writes a `dto-types` target that reads the host's document", async () => {
    await run();

    expect(readProjectConfiguration(tree, 'billing-types').targets?.['dto-types']).toEqual({
      dependsOn: ['shop-api:build'],
      inputs: [
        '...',
        { dependentTasksOutputFiles: '**/ShopApi_billing.json' },
        '{workspaceRoot}/apps/shop/api/**/*.cs',
        '{workspaceRoot}/apps/shop/api/*.csproj'
      ],
      options: {
        command:
          'openapi-typescript apps/shop/api/obj/ShopApi_billing.json --output {projectRoot}/src/lib/generated/billing.ts --redocly redocly.yaml'
      }
    });
  });

  it("depends implicitly on the domain's api libs and the shared api utils", async () => {
    await run();

    expect(readProjectConfiguration(tree, 'billing-types').implicitDependencies).toEqual([
      'billing-api',
      'dotnet-api-utils'
    ]);
  });

  it('exports the generated types, documents the lib and drops the sample code', async () => {
    await run();

    expect(tree.read(`${root}/src/index.ts`, 'utf-8')).toBe(
      "export type * from './lib/generated/billing';\n"
    );
    expect(tree.read(`${root}/README.md`, 'utf-8')).toContain("from '@acme/billing-types'");
    expect(tree.exists(`${root}/src/lib/billing-types.ts`)).toBe(false);
    expect(tree.exists(`${root}/src/lib/billing-types.spec.ts`)).toBe(false);
    expect(tree.exists(`${root}/vitest.config.mts`)).toBe(false);
  });

  it('references the api libs from the host and prints the `Program.cs` steps', async () => {
    const callback = await run();

    await callback();

    expect(runCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        args: [
          'add',
          'apps/shop/api/ShopApi.csproj',
          'reference',
          'apps/shop/billing/api/BillingApi.csproj'
        ]
      })
    );
    expect(info).toHaveBeenCalledWith(expect.stringContaining('AddOpenApi'));
  });

  it('creates nothing and prints the command to run when no host is chosen', async () => {
    vi.stubEnv('NX_INTERACTIVE', 'false');
    add('billing-shared-api', 'libs/billing/shared/api', [
      'type:api',
      'platform:backend',
      'domain:billing'
    ]);
    const changes = tree.listChanges().length;

    const callback = await run({ app: undefined });
    await callback();

    expect(tree.listChanges()).toHaveLength(changes);
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining('types-lib --domain=billing --host={project}')
    );
    vi.unstubAllEnvs();
  });

  it('refuses a second types lib for the domain', async () => {
    add('billing-types', root, ['type:types', 'platform:shared', 'domain:billing', 'app:shop']);

    await expect(run()).rejects.toThrow('already has a types lib');
  });

  it('refuses a name another project has', async () => {
    add('billing-types', 'libs/billing/types', ['type:types', 'platform:shared', 'domain:billing']);

    await expect(run()).rejects.toThrow('A project named billing-types already exists');
  });

  it('refuses a domain with no api lib', async () => {
    await expect(run({ domain: 'biling' })).rejects.toThrow('has no `api` lib');
  });

  it('rejects an app that is not in the workspace', async () => {
    await expect(run({ app: 'cli' })).rejects.toThrow('is not a project in this workspace');
  });
});
