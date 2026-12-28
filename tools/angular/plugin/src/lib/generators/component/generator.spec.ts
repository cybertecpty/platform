import { NAME_PATTERN } from '@cybertecpty/nx-utils';
import { componentGenerator } from '@nx/angular/generators';
import { addProjectConfiguration, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi, type MockedFunction } from 'vitest';
import { ngCompGenerator } from './generator';
import type { NgCompGeneratorOptions } from './schema';

vi.mock('@nx/angular/generators', () => ({ componentGenerator: vi.fn() }));

const componentGeneratorMock = componentGenerator as MockedFunction<typeof componentGenerator>;

const ROOT = 'libs/shop/feature';
const UNFORMATTED_FILE = `${ROOT}/src/example.ts`;
const BARREL = `${ROOT}/src/index.ts`;

function addProject(tree: Tree, tags: string[]): void {
  addProjectConfiguration(tree, 'shop-feature', {
    root: ROOT,
    sourceRoot: `${ROOT}/src`,
    projectType: 'library',
    tags
  });
}

describe('ngCompGenerator', () => {
  let tree: Tree;

  const generate = (overrides: Partial<NgCompGeneratorOptions> = {}): Promise<void> =>
    ngCompGenerator(tree, { name: 'book-card', project: 'shop-feature', ...overrides });

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    addProject(tree, ['type:feature']);
    // Stand-in for the Nx component generator: it writes a file that needs formatting.
    componentGeneratorMock.mockReset();
    componentGeneratorMock.mockImplementation((host: Tree) => {
      host.write(UNFORMATTED_FILE, 'export const example   =   1');

      return Promise.resolve();
    });
  });

  it.each(['core', 'feature', 'ui'])('accepts a %s project', async type => {
    tree = createTreeWithEmptyWorkspace();
    addProject(tree, [`type:${type}`]);

    await generate();

    expect(componentGeneratorMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an app project', ['type:app'], 'has type "app"'],
    ['a project with no type', [], 'has no type tag']
  ])('rejects %s and generates nothing', async (_label, tags, message) => {
    tree = createTreeWithEmptyWorkspace();
    addProject(tree, tags);

    await expect(generate()).rejects.toThrow(message);
    expect(componentGeneratorMock).not.toHaveBeenCalled();
  });

  it('throws when the project does not exist', async () => {
    await expect(generate({ project: 'missing' })).rejects.toThrow(/missing/);
    expect(componentGeneratorMock).not.toHaveBeenCalled();
  });

  it.each(['2fa', 'Book Card', 'book--card'])(
    'rejects the name "%s" and generates nothing',
    async name => {
      await expect(generate({ name })).rejects.toThrow(`Invalid name "${name}".`);
      expect(componentGeneratorMock).not.toHaveBeenCalled();
    }
  );

  it('places the component in its own folder directly under src/lib by default', async () => {
    await generate();

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({
        name: 'book-card',
        path: `${ROOT}/src/lib/book-card/book-card`
      })
    );
  });

  it.each([{ inlineTemplate: true }, { inlineStyle: true }])(
    'keeps the component in its own folder when only %o',
    async flags => {
      await generate(flags);

      expect(componentGeneratorMock).toHaveBeenCalledWith(
        tree,
        expect.objectContaining({ path: `${ROOT}/src/lib/book-card/book-card` })
      );
    }
  );

  it('places a component with an inline template and style directly in src/lib', async () => {
    await generate({ inlineTemplate: true, inlineStyle: true });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ path: `${ROOT}/src/lib/book-card` })
    );
    expect(tree.read(BARREL, 'utf-8')).toBe("export * from './lib/book-card';\n");
  });

  it('refuses to overwrite an existing inline component in src/lib', async () => {
    const path = `${ROOT}/src/lib/book-card.ts`;
    tree.write(path, '// edited');

    await expect(generate({ inlineTemplate: true, inlineStyle: true })).rejects.toThrow(
      `${path} already exist`
    );
    expect(componentGeneratorMock).not.toHaveBeenCalled();
  });

  it.each([
    ['book-card.html', {}],
    ['book-card.scss', { style: 'scss' }],
    ['book-card.css', {}],
    ['book-card.ng.html', { ngHtml: true }]
  ] as const)('refuses to replace an existing %s that has no component', async (file, options) => {
    const path = `${ROOT}/src/lib/${file}`;
    tree.write(path, '/* shared */');

    await expect(generate({ ...options, inlineTemplate: true, inlineStyle: true })).rejects.toThrow(
      `${path} already exist`
    );
    expect(componentGeneratorMock).not.toHaveBeenCalled();
  });

  it('puts an inline component in a given path', async () => {
    await generate({ path: 'shared/cards', inlineTemplate: true, inlineStyle: true });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ path: `${ROOT}/src/lib/shared/cards/book-card` })
    );
  });

  it('puts the component directly in a given path, relative to the project src/lib folder', async () => {
    await generate({ path: 'shared/cards' });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ name: 'book-card', path: `${ROOT}/src/lib/shared/cards/book-card` })
    );
  });

  it('names the component by name, whatever the path ends in', async () => {
    await generate({ path: 'widgets/promo' });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({
        name: 'book-card',
        path: `${ROOT}/src/lib/widgets/promo/book-card`
      })
    );
  });

  it.each(['book-card.ts', 'book-card.spec.ts'])(
    'refuses to overwrite an existing %s, and leaves it as it was',
    async file => {
      const path = `${ROOT}/src/lib/book-card/${file}`;
      tree.write(path, '// edited');

      await expect(generate()).rejects.toThrow(`${path} already exist`);
      expect(tree.read(path, 'utf-8')).toBe('// edited');
      expect(componentGeneratorMock).not.toHaveBeenCalled();
    }
  );

  it('looks for the file with its type in the name', async () => {
    const path = `${ROOT}/src/lib/book-card/book-card.component.ts`;
    tree.write(path, '// edited');

    await expect(generate({ type: 'component' })).rejects.toThrow(`${path} already exist`);
  });

  it('exports the component from the project barrel', async () => {
    await generate();

    expect(tree.read(BARREL, 'utf-8')).toBe("export * from './lib/book-card/book-card';\n");
  });

  it('exports a component with a type in its file name', async () => {
    await generate({ type: 'component' });

    expect(tree.read(BARREL, 'utf-8')).toBe(
      "export * from './lib/book-card/book-card.component';\n"
    );
  });

  it.each([
    ['../other/src/lib/x', 'other/src/lib/x'],
    ['../../../../outside', 'outside']
  ])('reads the path "%s" with the project src/lib folder as its root', async (path, folder) => {
    await generate({ path });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ path: `${ROOT}/src/lib/${folder}/book-card` })
    );
  });

  it('leaves the export to the Nx component generator for a component that is not standalone', async () => {
    await generate({ standalone: false, export: true });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ export: true })
    );
    expect(tree.exists(BARREL)).toBe(false);
  });

  it('leaves the Nx component generator to export nothing, so the barrel gets one line', async () => {
    await generate();

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ export: false })
    );
  });

  it('adds nothing to the barrel with export false', async () => {
    await generate({ export: false });

    expect(tree.exists(BARREL)).toBe(false);
  });

  it('adds nothing to the barrel for a default export, which export * would not re-export', async () => {
    await generate({ exportDefault: true });

    expect(tree.exists(BARREL)).toBe(false);
  });

  it('passes the other options on to the Nx component generator', async () => {
    await generate({ inlineStyle: true, style: 'css' });

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ inlineStyle: true, style: 'css' })
    );
  });

  it('does not let the Nx component generator format, so files are formatted once', async () => {
    await generate();

    expect(componentGeneratorMock).toHaveBeenCalledWith(
      tree,
      expect.objectContaining({ skipFormat: true })
    );
  });

  it('formats the files the Nx component generator wrote', async () => {
    await generate();

    expect(tree.read(UNFORMATTED_FILE, 'utf-8')).toBe('export const example = 1;\n');
  });

  it('leaves the files unformatted with skipFormat', async () => {
    await generate({ skipFormat: true });

    expect(tree.read(UNFORMATTED_FILE, 'utf-8')).toBe('export const example   =   1');
  });

  it('uses the same name pattern as schema.json', () => {
    const { properties } = JSON.parse(readFileSync(join(__dirname, 'schema.json'), 'utf-8')) as {
      properties: { name: { pattern: string } };
    };

    expect(properties.name.pattern).toBe(NAME_PATTERN.source);
  });
});
