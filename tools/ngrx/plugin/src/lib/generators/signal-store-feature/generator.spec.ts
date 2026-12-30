import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import { NAME_PATTERN } from '@cybertecpty/nx-utils';
import { addProjectConfiguration, type Tree } from '@nx/devkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { signalStoreFeatureGenerator } from './generator';
import type { SignalStoreFeatureGeneratorOptions } from './schema';
import schema from './schema.json';

const ROOT = 'libs/demo';
const FEATURE_DIR = `${ROOT}/src/lib`;
const BARREL = `${ROOT}/src/index.ts`;

function addProject(tree: Tree, tags: string[] = ['type:feature']): void {
  addProjectConfiguration(tree, 'demo', {
    root: ROOT,
    sourceRoot: `${ROOT}/src`,
    projectType: 'library',
    tags
  });
  tree.write(BARREL, "export * from './lib/existing';\n");
}

describe('signalStoreFeatureGenerator', () => {
  let tree: Tree;

  const generate = (options: Partial<SignalStoreFeatureGeneratorOptions> = {}) =>
    signalStoreFeatureGenerator(tree, { name: 'book-search', project: 'demo', ...options });
  const readFeature = (dir = FEATURE_DIR) => tree.read(`${dir}/with-book-search.ts`, 'utf-8');
  const readSpec = (dir = FEATURE_DIR) => tree.read(`${dir}/with-book-search.spec.ts`, 'utf-8');

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    addProject(tree);
  });

  it('writes the feature and its spec to `src/lib`, named for the feature', async () => {
    await generate();

    expect(tree.exists(`${FEATURE_DIR}/with-book-search.ts`)).toBe(true);
    expect(tree.exists(`${FEATURE_DIR}/with-book-search.spec.ts`)).toBe(true);
  });

  it('names the feature and its state after the feature name', async () => {
    await generate();

    const feature = readFeature();

    expect(feature).toContain('export type BookSearchFeatureState');
    expect(feature).toContain('export const initialBookSearchFeatureState: BookSearchFeatureState');
    expect(feature).toContain('export function withBookSearch(');
    expect(feature).toContain('withState(initialBookSearchFeatureState)');
  });

  it('imports and tests the feature in the generated spec', async () => {
    await generate();

    const spec = readSpec();

    expect(spec).toContain("import { withBookSearch } from './with-book-search';");
    expect(spec).toContain("describe('withBookSearch'");
    expect(spec).toContain('withBookSearch()');
    expect(spec).not.toContain('%=');
  });

  it('refuses to overwrite a feature that already exists, and leaves it as it was', async () => {
    await generate();
    tree.write(`${FEATURE_DIR}/with-book-search.ts`, '// edited by hand\n');

    await expect(generate()).rejects.toThrow(/with-book-search\.ts and .* already exist/);
    expect(readFeature()).toBe('// edited by hand\n');
  });

  it('places the feature in `directory` under the source `lib` folder', async () => {
    await generate({ directory: 'books/state' });

    expect(tree.exists(`${ROOT}/src/lib/books/state/with-book-search.ts`)).toBe(true);
  });

  it('exports the feature from the project barrel, relative to the source root', async () => {
    await generate();

    const barrel = tree.read(BARREL, 'utf-8');

    expect(barrel).toContain("export * from './lib/existing';");
    expect(barrel).toContain("export * from './lib/with-book-search';");
  });

  it('keeps a `directory` that climbs upwards inside `src/lib`', async () => {
    await generate({ directory: '../../books' });

    expect(tree.exists(`${ROOT}/src/lib/books/with-book-search.ts`)).toBe(true);
    expect(tree.read(BARREL, 'utf-8')).toContain("export * from './lib/books/with-book-search';");
  });

  it('exports from the `directory` it was placed in', async () => {
    await generate({ directory: 'books/state' });

    expect(tree.read(BARREL, 'utf-8')).toContain(
      "export * from './lib/books/state/with-book-search';"
    );
  });

  it('does not touch the barrel when `export` is false', async () => {
    await generate({ export: false });

    expect(tree.read(BARREL, 'utf-8')).toBe("export * from './lib/existing';\n");
  });

  it('writes the files without formatting them when `skipFormat` is true', async () => {
    await generate({ skipFormat: true });

    expect(tree.exists(`${FEATURE_DIR}/with-book-search.ts`)).toBe(true);
    expect(tree.exists(`${FEATURE_DIR}/with-book-search.spec.ts`)).toBe(true);
  });

  it('writes a well-formed feature when formatting is skipped', async () => {
    await generate({ skipFormat: true });

    expect(readFeature()).toContain(
      'return signalStoreFeature(\n    withState(initialBookSearchFeatureState)\n  );\n}'
    );
  });

  it.each(['api', 'testing', 'types'])('rejects a %s project and writes nothing', async type => {
    tree = createWorkspaceTreeFixture();
    addProject(tree, [`type:${type}`]);

    await expect(generate()).rejects.toThrow(`has type "${type}"`);
    expect(tree.exists(`${FEATURE_DIR}/with-book-search.ts`)).toBe(false);
    expect(tree.read(BARREL, 'utf-8')).toBe("export * from './lib/existing';\n");
  });

  it('accepts a utils project', async () => {
    tree = createWorkspaceTreeFixture();
    addProject(tree, ['type:utils']);

    await generate();

    expect(tree.exists(`${FEATURE_DIR}/with-book-search.ts`)).toBe(true);
  });

  it('throws when the project does not exist', async () => {
    await expect(generate({ project: 'missing' })).rejects.toThrow(/missing/);
  });

  it.each(['2fa', 'Book Search', 'book--search'])(
    'rejects the name "%s" and writes nothing',
    async name => {
      await expect(generate({ name })).rejects.toThrow(`Invalid name "${name}".`);
      expect(tree.exists(`${ROOT}/src/lib`)).toBe(false);
      expect(tree.read(BARREL, 'utf-8')).toBe("export * from './lib/existing';\n");
    }
  );

  it('rejects a name that already starts with `with-`, and writes nothing', async () => {
    await expect(generate({ name: 'with-book-search' })).rejects.toThrow(
      'Leave off the "with-" prefix'
    );
    expect(tree.exists(`${ROOT}/src/lib`)).toBe(false);
  });

  it('has a strict schema, so the CLI rejects an unlisted option', () => {
    expect(schema.additionalProperties).toBe(false);
  });
});

describe('schema.json name pattern', () => {
  it('matches NAME_PATTERN', () => {
    const { properties } = JSON.parse(readFileSync(join(__dirname, 'schema.json'), 'utf-8')) as {
      properties: { name: { pattern: string } };
    };

    expect(properties.name.pattern).toBe(NAME_PATTERN.source);
  });
});
