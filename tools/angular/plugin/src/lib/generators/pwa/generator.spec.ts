import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { GeneratorCallback, Tree } from '@nx/devkit';
import { wrapAngularDevkitSchematic } from '@nx/devkit/ngcli-adapter';
import { vi, type MockedFunction } from 'vitest';
import { ngPwaGenerator } from './generator';
import schema from './schema.json';

vi.mock('@nx/devkit/ngcli-adapter', () => ({ wrapAngularDevkitSchematic: vi.fn() }));

const wrapAngularDevkitSchematicMock = wrapAngularDevkitSchematic as MockedFunction<
  typeof wrapAngularDevkitSchematic
>;

describe('ngPwaGenerator', () => {
  it('has a strict schema, so the CLI rejects an unlisted option', () => {
    expect(schema.additionalProperties).toBe(false);
  });

  let tree: Tree;
  let installTask: GeneratorCallback;
  let fakeSchematic: MockedFunction<
    (host: Tree, options: Record<string, unknown>) => Promise<GeneratorCallback>
  >;

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    installTask = vi.fn();
    // Stand-in for the wrapped `@angular/pwa` schematic: it writes a file that needs formatting.
    fakeSchematic = vi.fn((host: Tree) => {
      host.write('apps/shop/core/public/manifest.webmanifest', '{"name":   "shop"}');
      host.write('apps/shop/core/src/example.ts', 'export const example   =   1');

      return Promise.resolve(installTask);
    });
    wrapAngularDevkitSchematicMock.mockReturnValue(fakeSchematic);
  });

  it('wraps the pwa schematic of the @angular/pwa package', async () => {
    await ngPwaGenerator(tree, { project: 'shop' });

    expect(wrapAngularDevkitSchematicMock).toHaveBeenCalledWith('@angular/pwa', 'pwa');
  });

  it('runs the schematic on the given project, and on that one only', async () => {
    await ngPwaGenerator(tree, { project: 'shop' });

    expect(fakeSchematic).toHaveBeenCalledTimes(1);
    expect(fakeSchematic).toHaveBeenCalledWith(tree, { project: 'shop' });
  });

  it('returns the callback of the schematic', async () => {
    await expect(ngPwaGenerator(tree, { project: 'shop' })).resolves.toBe(installTask);
  });

  it('formats the files the schematic wrote', async () => {
    await ngPwaGenerator(tree, { project: 'shop' });

    expect(tree.read('apps/shop/core/src/example.ts', 'utf-8')).toBe('export const example = 1;\n');
  });

  it('does not pass skipFormat on to the schematic', async () => {
    await ngPwaGenerator(tree, { project: 'shop', skipFormat: true });

    expect(fakeSchematic).toHaveBeenCalledWith(tree, { project: 'shop' });
  });

  it('leaves the files unformatted with skipFormat', async () => {
    await ngPwaGenerator(tree, { project: 'shop', skipFormat: true });

    expect(tree.read('apps/shop/core/src/example.ts', 'utf-8')).toBe(
      'export const example   =   1'
    );
  });

  it('rethrows the failure of the schematic', async () => {
    fakeSchematic.mockRejectedValue(new Error('Project is not defined in this workspace.'));

    await expect(ngPwaGenerator(tree, { project: 'missing' })).rejects.toThrow(
      'Project is not defined in this workspace.'
    );
  });
});
