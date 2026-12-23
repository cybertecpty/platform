import { createDependencyGraphFixture, createProjectNodeFixture } from '@cybertecpty/nx-testing';
import { createProjectGraphAsync, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { format, resolveConfig } from 'prettier';
import { vi } from 'vitest';
import { sourcesSyncGenerator } from './generator';

vi.mock('@nx/devkit', async importOriginal => ({
  ...(await importOriginal<typeof import('@nx/devkit')>()),
  createProjectGraphAsync: vi.fn()
}));

const STYLESHEET = 'apps/shop/src/tailwind.css';
const START = '/* sources-sync:start (written by `nx sync`, do not edit) */';
const END = '/* sources-sync:end */';

const app = createProjectNodeFixture({ name: 'shop', root: 'apps/shop', type: 'app' });
const core = createProjectNodeFixture({ name: 'core', tags: ['type:core'] });
const ui = createProjectNodeFixture({ name: 'ui', tags: ['type:ui'] });
ui.data.sourceRoot = 'libs/ui/lib';

const COMMENT =
  "/* source('./') limits Tailwind's automatic scan to this folder. Without it, the whole workspace is scanned. */";

const block = (...paths: string[]): string =>
  [START, ...paths.map(path => `@source '${path}';`), END].join('\n');

describe('sourcesSyncGenerator', () => {
  let tree: Tree;

  const useGraph = (...dependencies: [string, string][]): void => {
    vi.mocked(createProjectGraphAsync).mockResolvedValue(
      createDependencyGraphFixture([app, core, ui], dependencies)
    );
  };
  const read = (): string => tree.read(STYLESHEET, 'utf-8') ?? '';

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    tree.write(STYLESHEET, "@import 'tailwindcss';\n@import './preset.css';\n\n.a {\n}\n");
    useGraph(['shop', 'ui'], ['ui', 'core']);
  });

  it('writes a sorted block after the imports for direct and transitive libraries', async () => {
    await sourcesSyncGenerator(tree);

    expect(read()).toBe(
      `${COMMENT}\n@import 'tailwindcss' source('./');\n@import './preset.css';\n` +
        `${block('../../../libs/core/src', '../../../libs/ui/lib')}\n\n.a {\n}\n`
    );
  });

  it.each([
    ['core', true],
    ['feature', true],
    ['ui', true],
    ['data-access', false],
    ['testing', false],
    ['types', false],
    ['utils', false]
  ])('for a %s library, lists it: %s', async (type, listed) => {
    const lib = createProjectNodeFixture({ name: 'lib', tags: [`type:${type}`] });
    vi.mocked(createProjectGraphAsync).mockResolvedValue(
      createDependencyGraphFixture([app, lib], [['shop', 'lib']])
    );

    await sourcesSyncGenerator(tree);

    expect(read().includes("@source '../../../libs/lib/src';")).toBe(listed);
  });

  it('lists a library reached only through one it leaves out', async () => {
    const facade = createProjectNodeFixture({ name: 'facade', tags: ['type:data-access'] });
    vi.mocked(createProjectGraphAsync).mockResolvedValue(
      createDependencyGraphFixture(
        [app, facade, core],
        [
          ['shop', 'facade'],
          ['facade', 'core']
        ]
      )
    );

    await sourcesSyncGenerator(tree);

    expect(read()).toContain(block('../../../libs/core/src'));
  });

  it('reports the stylesheet it changed', async () => {
    await expect(sourcesSyncGenerator(tree)).resolves.toEqual({
      outOfSyncMessage: expect.any(String),
      outOfSyncDetails: [STYLESHEET]
    });
  });

  it('changes nothing on a second run, after Prettier has formatted the file', async () => {
    await sourcesSyncGenerator(tree);
    const config = await resolveConfig(`${process.cwd()}/${STYLESHEET}`);
    const formatted = await format(read(), { ...config, parser: 'css', plugins: [] });
    tree.write(STYLESHEET, formatted);

    await expect(sourcesSyncGenerator(tree)).resolves.toBeUndefined();
    expect(read()).toBe(formatted);
  });

  it('replaces a stale block where it stands', async () => {
    tree.write(STYLESHEET, `.a {\n}\n${block('../gone')}\n.b {\n}\n`);
    useGraph(['shop', 'core']);

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(`.a {\n}\n${block('../../../libs/core/src')}\n.b {\n}\n`);
  });

  it('empties the block when the app no longer depends on a library', async () => {
    tree.write(STYLESHEET, `${block('../gone')}\n`);
    useGraph();

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(`${block()}\n`);
  });

  it('writes the block at the top of a stylesheet without imports', async () => {
    tree.write(STYLESHEET, '.a {\n}\n');
    useGraph(['shop', 'core']);

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(`${block('../../../libs/core/src')}\n.a {\n}\n`);
  });

  it('limits automatic scanning to the app, even with no library to list', async () => {
    tree.write(STYLESHEET, '@import "tailwindcss" prefix(tw);\n');
    useGraph();

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(`${COMMENT}\n@import "tailwindcss" source('./') prefix(tw);\n`);
  });

  it.each(["source('../')", 'source(none)'])(
    'keeps an import that already says %s',
    async source => {
      tree.write(STYLESHEET, `@import 'tailwindcss' ${source};\n`);
      useGraph();

      await expect(sourcesSyncGenerator(tree)).resolves.toBeUndefined();
    }
  );

  it('leaves a stylesheet alone when there is nothing to list or limit', async () => {
    tree.write(STYLESHEET, '.a {\n}\n');
    useGraph();

    await expect(sourcesSyncGenerator(tree)).resolves.toBeUndefined();
    expect(read()).not.toContain(START);
  });

  it('ignores an app without a Tailwind stylesheet and a library with one', async () => {
    tree.delete(STYLESHEET);
    tree.write('libs/ui/src/tailwind.css', "@import 'tailwindcss';\n");

    await expect(sourcesSyncGenerator(tree)).resolves.toBeUndefined();
    expect(tree.exists(STYLESHEET)).toBe(false);
  });

  it.each([
    ['only a start marker', START],
    ['only an end marker', END],
    ['a stray start marker above a block', `${START}\n.a {\n}\n${block()}`],
    ['two blocks', `${block()}\n${block()}`],
    ['the markers in the wrong order', `${END}\n${START}`]
  ])('throws, changing nothing, on a stylesheet with %s', async (_, content) => {
    tree.write(STYLESHEET, `${content}\n`);

    await expect(sourcesSyncGenerator(tree)).rejects.toThrow(STYLESHEET);
    expect(read()).toBe(`${content}\n`);
  });

  it('keeps a source() that the import wraps onto the next line', async () => {
    tree.write(STYLESHEET, "@import 'tailwindcss'\n  source(none);\n");
    useGraph();

    await expect(sourcesSyncGenerator(tree)).resolves.toBeUndefined();
  });

  it('writes the block after the whole of an import that spans two lines', async () => {
    tree.write(STYLESHEET, "@import './a.css'\n  layer(base); /* a */\n.a {\n}\n");
    useGraph(['shop', 'core']);

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(
      `@import './a.css'\n  layer(base); /* a */\n${block('../../../libs/core/src')}\n.a {\n}\n`
    );
  });

  it.each([
    ['a commented-out import after the real ones', "/*\n@import './old.css';\n*/"],
    ['a comment that opens on the last import line', '/* a\n   b */']
  ])('keeps the block out of %s', async (_, comment) => {
    const gap = comment.startsWith('/* a') ? ' ' : '\n';
    const head = `@import 'tailwindcss' source('./');${gap}${comment}`;
    tree.write(STYLESHEET, `${head}\n`);
    useGraph(['shop', 'core']);

    await sourcesSyncGenerator(tree);

    const paths = block('../../../libs/core/src');
    expect(read()).toBe(
      gap === ' '
        ? `${head}\n${paths}\n`
        : `@import 'tailwindcss' source('./');\n${paths}\n${comment}\n`
    );
  });

  it('limits the real import, not one that is commented out', async () => {
    tree.write(STYLESHEET, "/*\n@import 'tailwindcss';\n*/\n@import 'tailwindcss';\n");
    useGraph();

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(
      `/*\n@import 'tailwindcss';\n*/\n${COMMENT}\n@import 'tailwindcss' source('./');\n`
    );
  });

  it('does not read a glob in a string as the start of a comment', async () => {
    tree.write(STYLESHEET, "@source '../x/**/*.ts';\n@import 'tailwindcss';\n/* a */\n");
    useGraph();

    await sourcesSyncGenerator(tree);

    expect(read()).toContain("@import 'tailwindcss' source('./');");
  });

  it('removes a byte-order mark, which would hide the first import', async () => {
    tree.write(STYLESHEET, "\uFEFF@import 'tailwindcss';\n");
    useGraph();

    await sourcesSyncGenerator(tree);

    expect(read()).toBe(`${COMMENT}\n@import 'tailwindcss' source('./');\n`);
  });
});
