import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration, readProjectConfiguration } from '@nx/devkit';
import { dtoTypesGenerator } from './generator';
import type { DtoTypesGeneratorOptions } from './schema';
import schema from './schema.json';

describe('dtoTypesGenerator', () => {
  let tree: Tree;

  const run = (options: Partial<DtoTypesGeneratorOptions> = {}) =>
    dtoTypesGenerator(tree, {
      project: 'billing-types',
      host: 'shop-api',
      skipFormat: true,
      ...options
    });

  const add = (name: string, root: string, tags: string[]) =>
    addProjectConfiguration(tree, name, { root, tags });

  const addApiLib = (name: string, domain: string) =>
    add(name, `libs/${name}`, ['type:api', 'platform:backend', `domain:${domain}`]);

  const lib = () => readProjectConfiguration(tree, 'billing-types');

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    add('shop-core', 'apps/shop/core', ['type:app', 'platform:frontend']);
    add('shop-api', 'apps/shop/api', ['type:app', 'platform:backend']);
    add('billing-types', 'libs/billing/types', ['type:types', 'platform:shared', 'domain:billing']);
    add('dotnet-api-utils', 'libs/shared/dotnet/api/utils', ['type:utils']);
    addApiLib('billing-api', 'billing');
    addApiLib('catalog-api', 'catalog');
    tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
  });

  it("adds a `dto-types` target that reads the host's document for the lib's domain", async () => {
    await run();

    expect(lib().targets?.['dto-types']).toEqual({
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

    expect(lib().implicitDependencies).toEqual(['billing-api', 'dotnet-api-utils']);
  });

  it("lists the domain's api libs whichever app owns them", async () => {
    add('blog-billing-api', 'apps/blog/billing/api', ['type:api', 'domain:billing', 'app:blog']);

    await run();

    expect(lib().implicitDependencies).toContain('blog-billing-api');
  });

  it('leaves out the shared api utils when the workspace has none', async () => {
    tree.delete('libs/shared/dotnet/api/utils/project.json');

    await run();

    expect(lib().implicitDependencies).toEqual(['billing-api']);
  });

  it('can be run again without repeating dependencies', async () => {
    await run();
    await run();

    expect(lib().implicitDependencies).toEqual(['billing-api', 'dotnet-api-utils']);
  });

  describe("the lib's entry point", () => {
    const index = () => tree.read('libs/billing/types/src/index.ts', 'utf-8');
    const generatedExport = "export type * from './lib/generated/billing';";

    it('gains the export of the generated types and keeps its own', async () => {
      tree.write('libs/billing/types/src/index.ts', "export * from './lib/money';\n");

      await run();

      expect(index()).toContain("export * from './lib/money';");
      expect(index()).toContain(generatedExport);
    });

    it('is left alone when it already exports the generated types', async () => {
      tree.write('libs/billing/types/src/index.ts', `${generatedExport}\n`);

      await run();

      expect(index()).toBe(`${generatedExport}\n`);
    });

    it('is created when the lib has none', async () => {
      await run();

      expect(index()).toContain(generatedExport);
    });
  });

  describe("a subdomain's types lib", () => {
    const project = 'billing-checkout-types';

    beforeEach(() => {
      add(project, 'libs/billing/checkout/types', ['type:types', 'domain:billing/checkout']);
      addApiLib('billing-checkout-api', 'billing/checkout');
      addApiLib('hyphenated-api', 'billing-checkout');
    });

    const subdomainLib = () => readProjectConfiguration(tree, project);

    it('names the document, the generated file and its export with a hyphen', async () => {
      await run({ project });

      expect(subdomainLib().targets?.['dto-types'].options.command).toBe(
        'openapi-typescript apps/shop/api/obj/ShopApi_billing-checkout.json --output {projectRoot}/src/lib/generated/billing-checkout.ts --redocly redocly.yaml'
      );
      expect(tree.read('libs/billing/checkout/types/src/index.ts', 'utf-8')).toContain(
        "export type * from './lib/generated/billing-checkout';"
      );
    });

    it("depends on the subdomain's api libs only", async () => {
      await run({ project });

      expect(subdomainLib().implicitDependencies).toEqual([
        'billing-checkout-api',
        'dotnet-api-utils'
      ]);
    });
  });

  it('rejects a project that is not a types lib', async () => {
    await expect(run({ project: 'billing-api' })).rejects.toThrow();
  });

  it('rejects a types lib with no domain', async () => {
    add('plain-types', 'libs/plain-types', ['type:types']);

    await expect(run({ project: 'plain-types' })).rejects.toThrow('to be assigned to a domain');
  });

  it.each([
    ['is not an app', 'billing-api'],
    ['is not a backend project', 'shop-core']
  ])('rejects a host that %s', async (_case, host) => {
    await expect(run({ host })).rejects.toThrow();
  });

  it('rejects a host with no `.csproj`', async () => {
    tree.delete('apps/shop/api/ShopApi.csproj');

    await expect(run()).rejects.toThrow('No .csproj in apps/shop/api.');
  });

  it('has a strict schema, so the CLI rejects an unlisted option', () => {
    expect(schema.additionalProperties).toBe(false);
  });
});
