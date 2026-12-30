import { lastCallArg } from '@cybertecpty/vitest-testing';
import type { Tree } from '@nx/devkit';
import * as devkit from '@nx/devkit';
import {
  addProjectConfiguration,
  names,
  readJson,
  readProjectConfiguration,
  updateProjectConfiguration
} from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { generatorGenerator as nxGeneratorGenerator } from '@nx/plugin/generators';
import { MockInstance, vi, type MockedFunction } from 'vitest';
import { nxGenGenerator } from './generator';
import type { NxGenGeneratorOptions } from './schema';
import schema from './schema.json';

vi.mock('@nx/plugin/generators', () => ({
  generatorGenerator: vi.fn()
}));

const nxGeneratorGeneratorMock = nxGeneratorGenerator as MockedFunction<
  typeof nxGeneratorGenerator
>;

const PLUGIN_ROOT = 'tools/demo/plugin';

/**
 * Stand-in for `@nx/plugin:generator`: writes the ambient `schema.d.ts`, the
 * `libs/${name}` boilerplate `generator.ts`, and (unless the runner is `none`)
 * a `generator.spec.ts` that imports the `Schema` interface — the exact
 * surface the wrapper is expected to rewrite.
 */
function fakeGeneratorGenerator(
  tree: Tree,
  options: { path: string; name: string; unitTestRunner?: string }
) {
  const dir = options.path.slice(0, options.path.lastIndexOf('/'));
  const { className } = names(options.name);

  // `@nx/plugin:generator` seeds an example `generateFiles` template.
  tree.write(`${dir}/files/src/index.ts.template`, 'const variable = "<%= name %>";');
  tree.write(
    `${dir}/schema.d.ts`,
    `export interface ${className}GeneratorSchema {\n  name: string;\n}\n`
  );
  tree.write(
    `${dir}/generator.ts`,
    [
      `import { addProjectConfiguration, formatFiles, type Tree } from '@nx/devkit';`,
      `import type { ${className}GeneratorSchema } from './schema';`,
      ``,
      `export async function ${names(options.name).propertyName}Generator(tree: Tree, options: ${className}GeneratorSchema) {`,
      `  const projectRoot = \`libs/\${options.name}\`;`,
      `  addProjectConfiguration(tree, options.name, { root: projectRoot });`,
      `  await formatFiles(tree);`,
      `}`,
      ``,
      `export default ${names(options.name).propertyName}Generator;`
    ].join('\n')
  );

  if (options.unitTestRunner !== 'none') {
    tree.write(
      `${dir}/generator.spec.ts`,
      [
        `import { ${names(options.name).propertyName}Generator } from './generator';`,
        `import { ${className}GeneratorSchema } from './schema';`,
        ``,
        `describe('${options.name} generator', () => {`,
        `  const options: ${className}GeneratorSchema = { name: 'test' };`,
        `  it('should run successfully', () => expect(options).toBeDefined());`,
        `});`
      ].join('\n')
    );
  }

  // `@nx/plugin:generator` appends the new entry to `generators.json`.
  const collectionPath = `${PLUGIN_ROOT}/generators.json`;
  const collection = JSON.parse(tree.read(collectionPath, 'utf-8') ?? '{"generators":{}}') as {
    generators: Record<string, unknown>;
  };
  collection.generators[options.name] = {
    factory: `./src/lib/generators/${options.name}/generator`,
    schema: `./src/lib/generators/${options.name}/schema.json`
  };
  tree.write(collectionPath, JSON.stringify(collection, null, 2));

  return Promise.resolve();
}

/** The options `@nx/plugin:generator` was called with on the most recent run. */
function forwardedOptions() {
  return lastCallArg(nxGeneratorGeneratorMock, 1, '`@nx/plugin:generator`');
}

function run(tree: Tree, options: Partial<NxGenGeneratorOptions> & { name: string }) {
  return nxGenGenerator(tree, { project: 'demo-plugin', ...options });
}

function seedPlugin(tree: Tree): void {
  addProjectConfiguration(tree, 'demo-plugin', {
    root: PLUGIN_ROOT,
    sourceRoot: `${PLUGIN_ROOT}/src`,
    projectType: 'library',
    tags: ['platform:tools', 'type:plugin']
  });
  tree.write(
    `${PLUGIN_ROOT}/src/index.ts`,
    `export { default as pluginGenerator } from './lib/generators/plugin/generator';\n`
  );
  tree.write(
    `${PLUGIN_ROOT}/generators.json`,
    JSON.stringify(
      { generators: { 'nx-plugin': { factory: './src/lib/generators/plugin/generator' } } },
      null,
      2
    )
  );
}

function setProjectTags(tree: Tree, tags: string[]): void {
  const config = readProjectConfiguration(tree, 'demo-plugin');
  updateProjectConfiguration(tree, 'demo-plugin', { ...config, tags });
}

describe('nxGenGenerator', () => {
  let tree: Tree;
  let formatFiles: MockInstance;

  beforeEach(() => {
    vi.clearAllMocks();
    tree = createTreeWithEmptyWorkspace();
    seedPlugin(tree);
    formatFiles = vi.spyOn(devkit, 'formatFiles').mockResolvedValue();
    nxGeneratorGeneratorMock.mockImplementation(
      fakeGeneratorGenerator as unknown as typeof nxGeneratorGenerator
    );
  });

  describe('target project', () => {
    it('delegates to `@nx/plugin:generator` with a path under the plugin `src/lib/generators`', async () => {
      await run(tree, { name: 'release-manifest' });

      expect(forwardedOptions()).toMatchObject({
        path: 'tools/demo/plugin/src/lib/generators/release-manifest/generator.ts',
        name: 'release-manifest',
        unitTestRunner: 'vitest',
        skipFormat: true
      });
    });

    it('places the generator under `directory` when given, keeping the collection name', async () => {
      await run(tree, { name: 'nx-gen', directory: 'generator' });

      expect(forwardedOptions()).toMatchObject({
        path: 'tools/demo/plugin/src/lib/generators/generator/generator.ts',
        name: 'nx-gen'
      });
    });

    it('rejects a project that is not tagged `type:plugin`, before delegating', async () => {
      setProjectTags(tree, ['platform:tools', 'type:utils']);

      await expect(run(tree, { name: 'demo' })).rejects.toThrow(/not a plugin/);
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });

    it('rejects a `name` that would not form valid identifiers, before delegating', async () => {
      await expect(run(tree, { name: '1password-sync' })).rejects.toThrow('starting with a letter');
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });

    it('accepts a digit-leading `directory`, which is only a folder', async () => {
      await run(tree, { name: 'demo', directory: '2nd-pass' });

      expect(forwardedOptions().path).toBe(
        'tools/demo/plugin/src/lib/generators/2nd-pass/generator.ts'
      );
    });

    it('rejects a malformed `directory` before delegating', async () => {
      await expect(run(tree, { name: 'demo', directory: 'Bad/Seg' })).rejects.toThrow(
        'must be lowercase alphanumeric words joined by single hyphens'
      );
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });
  });

  describe('generated files', () => {
    const genDir = `${PLUGIN_ROOT}/src/lib/generators/release-manifest`;

    it('swaps the ambient `schema.d.ts` for a type-checked `schema.ts` with an `Options` interface', async () => {
      await run(tree, { name: 'release-manifest' });

      expect(tree.exists(`${genDir}/schema.d.ts`)).toBe(false);

      const schema = tree.read(`${genDir}/schema.ts`, 'utf-8');
      expect(schema).toContain('export interface ReleaseManifestGeneratorOptions');
      expect(schema).not.toContain('GeneratorSchema');
    });

    it('writes a strict `schema.json` that lists the starter option', async () => {
      await run(tree, { name: 'release-manifest', description: 'Writes a "manifest".' });

      expect(readJson(tree, `${genDir}/schema.json`)).toMatchObject({
        description: 'Writes a "manifest".',
        properties: { name: { type: 'string' } },
        required: ['name'],
        additionalProperties: false
      });
    });

    it('replaces the boilerplate `generator.ts` with a minimal starter', async () => {
      await run(tree, { name: 'release-manifest' });

      const generator = tree.read(`${genDir}/generator.ts`, 'utf-8') ?? '';
      expect(generator).toContain('export async function releaseManifestGenerator');
      expect(generator).toContain('ReleaseManifestGeneratorOptions');
      expect(generator).toContain('formatFiles');
      expect(generator).not.toContain('addProjectConfiguration');
      expect(generator).not.toContain('libs/');
    });

    it('drops the upstream example `files/` template so the starter is clean', async () => {
      await run(tree, { name: 'release-manifest' });

      expect(tree.exists(`${genDir}/files/src/index.ts.template`)).toBe(false);
    });

    it('writes a README with the description and a usage command', async () => {
      tree.write(
        `${PLUGIN_ROOT}/package.json`,
        JSON.stringify({ name: '@cybertecpty/demo-plugin' })
      );

      await run(tree, { name: 'release-manifest', description: 'Write <a> & "b".' });

      const readme = tree.read(`${genDir}/README.md`, 'utf-8') ?? '';
      expect(readme).toContain('# `release-manifest` generator');
      expect(readme).toContain('Write <a> & "b".');
      expect(readme).toContain('nx g @cybertecpty/demo-plugin:release-manifest {name}');
    });

    it('leaves a purpose TODO in the README and falls back to the project name', async () => {
      await run(tree, { name: 'release-manifest' });

      const readme = tree.read(`${genDir}/README.md`, 'utf-8') ?? '';
      expect(readme).toContain('TODO: describe what the `release-manifest` generator scaffolds.');
      expect(readme).toContain('nx g demo-plugin:release-manifest {name}');
    });

    it('fails loudly if `@nx/plugin:generator` stops emitting `schema.d.ts`', async () => {
      nxGeneratorGeneratorMock.mockImplementationOnce((tree, options) => {
        const dir = options.path.slice(0, options.path.lastIndexOf('/'));
        tree.write(`${dir}/generator.ts`, 'export default () => undefined;');
        return Promise.resolve();
      });

      await expect(run(tree, { name: 'release-manifest' })).rejects.toThrow(
        /did not emit .*schema\.d\.ts/
      );
    });

    it('regenerates the spec against the `Options` interface', async () => {
      await run(tree, { name: 'release-manifest' });

      const spec = tree.read(`${genDir}/generator.spec.ts`, 'utf-8') ?? '';
      expect(spec).toContain('ReleaseManifestGeneratorOptions');
      expect(spec).not.toContain('GeneratorSchema');
    });

    it('writes a spec on `vi`, not `jest`', async () => {
      await run(tree, { name: 'release-manifest' });

      const spec = tree.read(`${genDir}/generator.spec.ts`, 'utf-8') ?? '';
      expect(spec).toContain("import { vi } from 'vitest';");
      expect(spec).toContain('vi.spyOn(logger');
      expect(spec).not.toContain('jest');
    });

    it('rejects `unitTestRunner: jest`, pointing to ADR 0018, before delegating', async () => {
      await expect(
        run(tree, { name: 'release-manifest', unitTestRunner: 'jest' as 'vitest' })
      ).rejects.toThrow('ADR 0018');
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });

    it('writes no spec when the unit-test runner is `none`', async () => {
      await run(tree, { name: 'release-manifest', unitTestRunner: 'none' });

      expect(forwardedOptions().unitTestRunner).toBe('none');
      expect(tree.exists(`${genDir}/generator.spec.ts`)).toBe(false);
    });
  });

  describe('plugin entry point', () => {
    const indexPath = `${PLUGIN_ROOT}/src/index.ts`;

    it('re-exports the generator default under its function name and the options type', async () => {
      await run(tree, { name: 'release-manifest' });

      const index = tree.read(indexPath, 'utf-8') ?? '';
      expect(index).toContain(
        `export { default as releaseManifestGenerator } from './lib/generators/release-manifest/generator';`
      );
      expect(index).toContain(
        `export type { ReleaseManifestGeneratorOptions } from './lib/generators/release-manifest/schema';`
      );
    });
  });

  describe('existing generators', () => {
    it('refuses to regenerate a generator whose folder exists, before delegating', async () => {
      await run(tree, { name: 'release-manifest' });
      nxGeneratorGeneratorMock.mockClear();

      await expect(run(tree, { name: 'release-manifest' })).rejects.toThrow(
        'already exists. Delete it first to regenerate it'
      );
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });

    it('refuses a name already in `generators.json`, even under another folder', async () => {
      await expect(run(tree, { name: 'nx-plugin', directory: 'other' })).rejects.toThrow(
        'already has a "nx-plugin" generator'
      );
      expect(nxGeneratorGeneratorMock).not.toHaveBeenCalled();
    });
  });

  describe('plugin generators collection', () => {
    const collectionPath = `${PLUGIN_ROOT}/generators.json`;

    function collectionKeys(tree: Tree): string[] {
      const collection = JSON.parse(tree.read(collectionPath, 'utf-8') ?? '{}') as {
        generators: Record<string, unknown>;
      };
      return Object.keys(collection.generators);
    }

    it('alpha-sorts the collection after `@nx/plugin:generator` appends the new entry', async () => {
      await run(tree, { name: 'aaa-first' });

      expect(collectionKeys(tree)).toEqual(['aaa-first', 'nx-plugin']);
    });

    it('keeps the collection sorted across successive generators', async () => {
      await run(tree, { name: 'zzz-last' });
      await run(tree, { name: 'mmm-middle' });

      expect(collectionKeys(tree)).toEqual(['mmm-middle', 'nx-plugin', 'zzz-last']);
    });
  });

  describe('plugin package.json', () => {
    it('re-sorts the dependencies after `@nx/plugin:generator` hoists `@nx/devkit`', async () => {
      const packageJsonPath = `${PLUGIN_ROOT}/package.json`;
      tree.write(
        packageJsonPath,
        JSON.stringify({ dependencies: { '@cybertecpty/nx-utils': '0.0.1', tslib: '^2.3.0' } })
      );
      nxGeneratorGeneratorMock.mockImplementationOnce(async (tree, options) => {
        await (fakeGeneratorGenerator as unknown as typeof nxGeneratorGenerator)(tree, options);
        devkit.updateJson(tree, packageJsonPath, (json: { dependencies: object }) => {
          json.dependencies = { '@nx/devkit': '23.1.1', ...json.dependencies };
          return json;
        });
      });

      await run(tree, { name: 'demo' });

      const { dependencies } = devkit.readJson<{ dependencies: object }>(tree, packageJsonPath);
      expect(Object.keys(dependencies)).toEqual(['@cybertecpty/nx-utils', '@nx/devkit', 'tslib']);
    });
  });

  describe('formatting', () => {
    it('delegates formatting so it runs once, at the end', async () => {
      await run(tree, { name: 'demo' });

      expect(forwardedOptions().skipFormat).toBe(true);
      expect(formatFiles).toHaveBeenCalledTimes(1);
    });

    it('skips formatting when `skipFormat` is set', async () => {
      await run(tree, { name: 'demo', skipFormat: true });

      expect(formatFiles).not.toHaveBeenCalled();
    });
  });

  it('has a strict schema, so the CLI rejects an unlisted option', () => {
    expect(schema.additionalProperties).toBe(false);
  });
});
