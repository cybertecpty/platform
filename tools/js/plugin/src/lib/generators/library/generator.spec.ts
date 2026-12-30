import { createFakeLibraryGenerator, createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as nxUtils from '@cybertecpty/nx-utils';
import { lastCallArg } from '@cybertecpty/vitest-testing';
import type { Tree } from '@nx/devkit';
import * as devkit from '@nx/devkit';
import { addProjectConfiguration, readJson } from '@nx/devkit';
import { libraryGenerator as nxJsLibraryGenerator } from '@nx/js';
import { MockInstance, vi, type MockedFunction } from 'vitest';
import { jsLibGenerator } from './generator';
import type { JsLibGeneratorOptions } from './schema';

vi.mock('@nx/js', () => ({
  libraryGenerator: vi.fn()
}));

const nxJsLibraryGeneratorMock = nxJsLibraryGenerator as MockedFunction<
  typeof nxJsLibraryGenerator
>;

/** Stand-in for `@nx/js:library`, which also writes the `tsconfig.lib.json` the real one would. */
const fakeNxJsLibraryGenerator = createFakeLibraryGenerator({
  tsConfigLib: {
    compilerOptions: { outDir: '../../../dist/out-tsc', declaration: true, types: ['node'] }
  }
});

/** The options `@nx/js:library` was called with on the most recent run. */
function forwardedOptions() {
  return lastCallArg(nxJsLibraryGeneratorMock, 1, '`@nx/js:library`');
}

function run(
  tree: Tree,
  options: Partial<JsLibGeneratorOptions> & Pick<JsLibGeneratorOptions, 'type'>
) {
  // Cast: several tests deliberately omit required options to exercise the runtime validation.
  return jsLibGenerator(tree, options as JsLibGeneratorOptions);
}

describe('jsLibGenerator', () => {
  let tree: Tree;
  let formatFiles: MockInstance;
  let loggerWarn: MockInstance;

  beforeEach(() => {
    vi.clearAllMocks();
    tree = createWorkspaceTreeFixture({
      tsConfigPaths: { '@cybertecpty/zzz-existing': ['./tools/zzz/existing/src/index.ts'] }
    });
    tree.write(nxUtils.DOMAIN_FAMILIES_PATH, '{ "domains": {} }');
    formatFiles = vi.spyOn(devkit, 'formatFiles').mockResolvedValue();
    loggerWarn = vi.spyOn(devkit.logger, 'warn').mockImplementation(() => undefined);
    nxJsLibraryGeneratorMock.mockImplementation(
      fakeNxJsLibraryGenerator as unknown as typeof nxJsLibraryGenerator
    );
  });

  describe('project-option normalization', () => {
    it('derives the name and directory from `domain`/`platform`/`type` per ADR 0009', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      expect(forwardedOptions()).toMatchObject({
        name: 'billing-types',
        directory: 'libs/billing/types'
      });
    });

    it('derives the name and directory with an explicit `group`', async () => {
      await run(tree, {
        domain: 'shared',
        platform: 'shared',
        type: 'utils',
        group: 'orchestration'
      });

      expect(forwardedOptions()).toMatchObject({
        name: 'orchestration-utils',
        directory: 'libs/shared/orchestration/utils'
      });
    });

    it('derives the name and directory with a nested `group`', async () => {
      await run(tree, {
        domain: 'shared',
        platform: 'shared',
        type: 'utils',
        group: 'format/currency'
      });

      expect(forwardedOptions()).toMatchObject({
        name: 'format-currency-utils',
        directory: 'libs/shared/format/currency/utils',
        tags: 'domain:shared,platform:shared,type:utils'
      });
    });

    it('derives the name and directory from a multi-segment (subdomain) domain', async () => {
      await run(tree, { domain: 'billing/checkout', platform: 'shared', type: 'types' });

      expect(forwardedOptions()).toMatchObject({
        name: 'billing-checkout-types',
        directory: 'libs/billing/checkout/types'
      });
    });

    it('takes `name` as a literal override while still deriving the directory from `domain`/`type`', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'types',
        name: 'legacy-billing-types'
      });

      expect(forwardedOptions()).toMatchObject({
        name: 'legacy-billing-types',
        directory: 'libs/billing/types'
      });
    });

    it('forwards the derived tags, with a multi-segment domain as one tag that keeps the `/`', async () => {
      await run(tree, { domain: 'billing/checkout', platform: 'shared', type: 'types' });

      expect(forwardedOptions().tags).toBe(
        'app:any,domain:billing/checkout,platform:shared,type:types'
      );
    });

    it('appends key:value freeform tags after the derived ones', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'types',
        tags: 'lint:strict'
      });

      expect(forwardedOptions().tags).toBe(
        'app:any,domain:billing,lint:strict,platform:shared,type:types'
      );
    });

    it('rejects a malformed `domain` before delegating', async () => {
      await expect(
        run(tree, { domain: 'Billing', platform: 'shared', type: 'types' })
      ).rejects.toThrow('must be lowercase alphanumeric words joined by single hyphens');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a doubled-slash `domain` before delegating', async () => {
      await expect(
        run(tree, { domain: 'billing//checkout', platform: 'shared', type: 'types' })
      ).rejects.toThrow('must be lowercase alphanumeric words joined by single hyphens');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('adds the boundary row a new domain is missing', async () => {
      await run(tree, { domain: 'billing/checkout', platform: 'shared', type: 'types' });

      expect(readJson(tree, nxUtils.DOMAIN_FAMILIES_PATH)).toEqual({
        domains: { billing: ['checkout'] }
      });
    });

    it('leaves the boundary rows alone when the run is rejected', async () => {
      await expect(
        run(tree, { domain: 'billing', platform: 'shared', type: 'utils', group: 'cart' })
      ).rejects.toThrow();

      expect(readJson(tree, nxUtils.DOMAIN_FAMILIES_PATH)).toEqual({ domains: {} });
    });

    it('rejects a `group` in a product domain before delegating', async () => {
      await expect(
        run(tree, { domain: 'billing', platform: 'shared', type: 'utils', group: 'cart' })
      ).rejects.toThrow('`--group` is only allowed in the `shared` domain');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a derived tag key in `tags` before delegating', async () => {
      await expect(
        run(tree, { domain: 'billing', platform: 'shared', type: 'utils', tags: 'domain:shared' })
      ).rejects.toThrow('`--tags` cannot set `domain:shared`');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a malformed `group` before delegating', async () => {
      await expect(
        run(tree, { domain: 'shared', platform: 'shared', type: 'utils', group: 'Bad_Group' })
      ).rejects.toThrow('must be lowercase alphanumeric words joined by single hyphens');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });
  });

  describe('libs owned by an app (`--app`)', () => {
    beforeEach(() => {
      addProjectConfiguration(tree, 'cybertec-io', {
        root: 'apps/cybertec-io',
        tags: ['app:cybertec-io', 'platform:frontend', 'type:app']
      });
      addProjectConfiguration(tree, 'gamers-source-api', {
        root: 'apps/gamers-source/api',
        tags: ['app:gamers-source', 'platform:backend', 'type:app']
      });
    });

    it('places the lib under `apps/<app>` and tags it `app:<app>`, keeping the derived name', async () => {
      await run(tree, {
        app: 'cybertec-io',
        domain: 'billing/checkout',
        platform: 'shared',
        type: 'utils'
      });

      expect(forwardedOptions()).toMatchObject({
        name: 'billing-checkout-utils',
        directory: 'apps/cybertec-io/billing/checkout/utils',
        tags: 'app:cybertec-io,domain:billing/checkout,platform:shared,type:utils'
      });
    });

    it('does not forward `app` to `@nx/js:library`', async () => {
      await run(tree, { app: 'cybertec-io', domain: 'billing', platform: 'shared', type: 'types' });

      expect(forwardedOptions()).not.toHaveProperty('app');
    });

    it('keeps a product-domain lib under `libs`, tagged `app:any`, without `app`', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      expect(forwardedOptions()).toMatchObject({
        directory: 'libs/billing/types',
        tags: 'app:any,domain:billing,platform:shared,type:types'
      });
    });

    it('rejects an app that is not in the workspace before delegating', async () => {
      await expect(
        run(tree, { app: 'missing', domain: 'billing', platform: 'shared', type: 'types' })
      ).rejects.toThrow('`app` "missing" is not a project in this workspace.');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects the `shared` domain before delegating', async () => {
      await expect(
        run(tree, { app: 'cybertec-io', domain: 'shared', platform: 'shared', type: 'types' })
      ).rejects.toThrow('`app` cannot be set for the `shared` domain');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects `--platform=tools` before delegating', async () => {
      await expect(
        run(tree, { app: 'cybertec-io', group: 'git', platform: 'tools', type: 'types' })
      ).rejects.toThrow('`app` cannot be set for a `platform:tools` project.');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a lib whose platform differs from its app’s before delegating', async () => {
      await expect(
        run(tree, {
          app: 'gamers-source',
          domain: 'billing',
          platform: 'frontend',
          type: 'types'
        })
      ).rejects.toThrow(
        'A `platform:frontend` lib cannot belong to `gamers-source`, a `platform:backend` app.'
      );
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });
  });

  describe('frontend framework libraries', () => {
    it.each(['utils', 'testing'] as const)(
      'rejects a `platform:frontend` `%s` library, pointing to the Angular generator',
      async type => {
        await expect(run(tree, { domain: 'billing', platform: 'frontend', type })).rejects.toThrow(
          '@cybertecpty/angular-plugin:ng-lib'
        );
        expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
      }
    );

    it('allows a `platform:frontend` `types` library', async () => {
      await run(tree, { domain: 'billing', platform: 'frontend', type: 'types' });

      expect(forwardedOptions()).toMatchObject({
        tags: 'app:any,domain:billing,platform:frontend,type:types'
      });
    });
  });

  describe('`platform:tools` projects', () => {
    it('places a tools library under `tools/[<group>/]<type>` with no `domain:` tag', async () => {
      await run(tree, { platform: 'tools', group: 'nx', type: 'testing' });

      expect(forwardedOptions()).toMatchObject({
        name: 'nx-testing',
        directory: 'tools/nx/testing',
        tags: 'platform:tools,type:testing'
      });
    });

    it('rejects a `domain` for a tools library — tools projects are domain-exempt', async () => {
      await expect(
        run(tree, { domain: 'billing', platform: 'tools', group: 'nx', type: 'utils' })
      ).rejects.toThrow('`domain` cannot be set for `platform:tools`');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a missing `domain` for every platform except `tools`', async () => {
      await expect(run(tree, { platform: 'shared', type: 'utils' })).rejects.toThrow(
        '`domain` must be provided for every `platform` except `tools`'
      );
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });
  });

  describe('unit-test runner', () => {
    it('rejects `unitTestRunner: jest`, pointing to ADR 0018, before delegating', async () => {
      const result = run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'types',
        unitTestRunner: 'jest' as 'vitest'
      });

      await expect(result).rejects.toThrow('ADR 0018');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('writes a Vitest config extending the base config and no Jest config', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'utils',
        testEnvironment: 'jsdom'
      });

      const config = tree.read('libs/billing/utils/vitest.config.mts', 'utf-8');

      expect(config).toContain('createBaseVitestConfig');
      expect(config).toContain("name: 'billing-utils'");
      expect(config).toContain("environment: 'jsdom'");
      expect(tree.exists('libs/billing/utils/jest.config.cts')).toBe(false);
    });

    it('writes no Vitest config when there is no unit-test runner', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'frontend',
        type: 'types',
        unitTestRunner: 'none'
      });

      expect(tree.exists('libs/billing/types/vitest.config.mts')).toBe(false);
    });
  });

  describe('sample code and test setup', () => {
    /** Writes upstream's sample source, which the shared fake leaves out. */
    function writeSamplesFor(type: 'types' | 'utils') {
      nxJsLibraryGeneratorMock.mockImplementation((async (host: Tree, options: never) => {
        await fakeNxJsLibraryGenerator(host, options);

        const { directory, name } = options as { directory: string; name: string };
        host.write(`${directory}/src/index.ts`, `export * from './lib/${name}';\n`);
        host.write(`${directory}/src/lib/${name}.ts`, '');
        host.write(`${directory}/src/lib/${name}.spec.ts`, '');
      }) as unknown as typeof nxJsLibraryGenerator);

      return run(tree, { domain: 'billing', platform: 'shared', type });
    }

    it('leaves a `types` lib with no sample code and no Vitest config', async () => {
      await writeSamplesFor('types');

      const root = 'libs/billing/types';

      expect(tree.exists(`${root}/src/lib/billing-types.ts`)).toBe(false);
      expect(tree.exists(`${root}/src/lib/billing-types.spec.ts`)).toBe(false);
      expect(tree.exists(`${root}/vitest.config.mts`)).toBe(false);
      expect(tree.read(`${root}/src/index.ts`, 'utf-8')).toBe('export {};\n');
    });

    it('keeps the `typecheck` target of a `types` lib', async () => {
      await writeSamplesFor('types');

      expect(readJson(tree, 'libs/billing/types/project.json').targets).toHaveProperty('typecheck');
    });

    it('keeps them for any other type', async () => {
      await writeSamplesFor('utils');

      const root = 'libs/billing/utils';

      expect(tree.exists(`${root}/src/lib/billing-utils.ts`)).toBe(true);
      expect(tree.exists(`${root}/src/lib/billing-utils.spec.ts`)).toBe(true);
      expect(tree.exists(`${root}/vitest.config.mts`)).toBe(true);
      expect(tree.read(`${root}/src/index.ts`, 'utf-8')).toContain('./lib/billing-utils');
    });
  });

  describe('option passthrough and defaults', () => {
    it('applies the workspace defaults when options are omitted', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      expect(forwardedOptions()).toMatchObject({
        bundler: 'none',
        linter: 'eslint',
        unitTestRunner: 'vitest',
        publishable: false,
        enableTypedLinting: false,
        skipTsConfig: false,
        skipPackageJson: false,
        skipTypeCheck: false,
        testEnvironment: 'node',
        strict: true,
        minimal: false,
        skipFormat: true
      });
    });

    it('forwards explicit options unchanged', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'frontend',
        type: 'types',
        bundler: 'tsc',
        linter: 'none',
        unitTestRunner: 'none',
        publishable: true,
        importPath: '@cybertecpty/billing-types',
        useProjectJson: true,
        enableTypedLinting: true,
        skipTsConfig: true,
        skipPackageJson: true,
        skipTypeCheck: true,
        includeBabelRc: true,
        testEnvironment: 'jsdom',
        strict: false,
        minimal: true
      });

      expect(forwardedOptions()).toMatchObject({
        bundler: 'tsc',
        linter: 'none',
        unitTestRunner: 'none',
        publishable: true,
        importPath: '@cybertecpty/billing-types',
        useProjectJson: true,
        enableTypedLinting: true,
        skipTsConfig: true,
        skipPackageJson: true,
        skipTypeCheck: true,
        includeBabelRc: true,
        testEnvironment: 'jsdom',
        strict: false,
        minimal: true
      });
    });

    it('always delegates formatting so it runs once, after normalization', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      expect(forwardedOptions().skipFormat).toBe(true);
      expect(formatFiles).toHaveBeenCalledTimes(1);
    });

    it('skips formatting when `skipFormat` is set', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types', skipFormat: true });

      expect(formatFiles).not.toHaveBeenCalled();
    });

    it('re-sorts `tsconfig.base.json` paths alphabetically after delegating', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      const { paths } = readJson(tree, 'tsconfig.base.json').compilerOptions;
      expect(Object.keys(paths)).toEqual([
        '@cybertecpty/billing-types',
        '@cybertecpty/zzz-existing'
      ]);
    });

    it('adds a `typecheck` target stub that inherits from nx.json target defaults', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      const { targets } = devkit.readProjectConfiguration(tree, 'billing-types');

      expect(targets?.typecheck).toEqual({});
      expect(targets?.build).toBeDefined();
    });

    it('skips the `typecheck` stub when there is no unit-test runner', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'frontend',
        type: 'types',
        unitTestRunner: 'none'
      });

      const { targets } = devkit.readProjectConfiguration(tree, 'billing-types');

      expect(targets?.typecheck).toBeUndefined();
    });

    it("adds `vitest/globals` to `tsconfig.lib.json`'s `compilerOptions.types` for a `type:testing` library", async () => {
      await run(tree, { platform: 'tools', group: 'nx', type: 'testing' });

      const tsConfig = readJson(tree, 'tools/nx/testing/tsconfig.lib.json');

      expect(tsConfig.compilerOptions.types).toEqual(['node', 'vitest/globals']);
    });

    it('does not touch `tsconfig.lib.json` types for a non-testing library', async () => {
      await run(tree, { domain: 'billing', platform: 'frontend', type: 'types' });

      const tsConfig = readJson(tree, 'libs/billing/types/tsconfig.lib.json');

      expect(tsConfig.compilerOptions.types).toEqual(['node']);
    });

    it('drops `node` from `tsconfig.lib.json` types for a `platform:shared` library (ADR 0004)', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'types' });

      const tsConfig = readJson(tree, 'libs/billing/types/tsconfig.lib.json');

      expect(tsConfig.compilerOptions.types).toEqual([]);
    });

    it('keeps `vitest/globals` but drops `node` for a `platform:shared` `type:testing` library', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'testing' });

      const tsConfig = readJson(tree, 'libs/billing/testing/tsconfig.lib.json');

      expect(tsConfig.compilerOptions.types).toEqual(['vitest/globals']);
    });

    it('rejects `unitTestRunner: none` for a `platform:shared` library, which would get no `typecheck`', async () => {
      await expect(
        run(tree, { domain: 'billing', platform: 'shared', type: 'types', unitTestRunner: 'none' })
      ).rejects.toThrow('`unitTestRunner: none` is not allowed for `platform:shared`');
      expect(nxJsLibraryGeneratorMock).not.toHaveBeenCalled();
    });

    it('forces a `type:testing` library to `bundler: none` even when a buildable bundler is requested', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'testing',
        bundler: 'tsc'
      });

      expect(forwardedOptions().bundler).toBe('none');
      expect(loggerWarn).toHaveBeenCalledWith(
        expect.stringContaining('"testing" library type cannot be buildable')
      );
    });

    it('does not warn when a `type:testing` library already requests `bundler: none`', async () => {
      await run(tree, { domain: 'billing', platform: 'shared', type: 'testing' });

      expect(forwardedOptions().bundler).toBe('none');
      expect(loggerWarn).not.toHaveBeenCalled();
    });

    it('leaves a non-testing library’s requested bundler untouched', async () => {
      await run(tree, {
        domain: 'billing',
        platform: 'shared',
        type: 'types',
        bundler: 'tsc'
      });

      expect(forwardedOptions().bundler).toBe('tsc');
      expect(loggerWarn).not.toHaveBeenCalled();
    });

    it('returns the delegated task wrapped in a serial runner', async () => {
      const task = vi.fn();
      nxJsLibraryGeneratorMock.mockImplementationOnce(((
        tree: Tree,
        options: { name: string; directory: string }
      ) => {
        addProjectConfiguration(tree, options.name, { root: options.directory, targets: {} });
        return Promise.resolve(task);
      }) as unknown as typeof nxJsLibraryGenerator);

      const callback = await run(tree, { domain: 'billing', platform: 'frontend', type: 'types' });
      await callback();

      expect(task).toHaveBeenCalledTimes(1);
    });
  });
});
