import { logger, workspaceRoot, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import AdmZip from 'adm-zip';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import * as tar from 'tar';
import { vi, type MockInstance } from 'vitest';
import { fileArchiveGenerator } from './generator';
import type { FileArchiveGeneratorOptions } from './schema';
import schema from './schema.json';

const extractZipEntries = (buffer: Buffer): Record<string, string> =>
  Object.fromEntries(
    new AdmZip(buffer)
      .getEntries()
      .map(entry => [entry.entryName, entry.getData().toString('utf-8')])
  );

const listTarEntryNames = async (buffer: Buffer): Promise<string[]> => {
  const dir = await mkdtemp(join(tmpdir(), 'file-archive-generator-'));

  try {
    const archivePath = join(dir, 'archive.tar');
    await writeFile(archivePath, buffer);

    const names: string[] = [];
    await tar.t({ file: archivePath, onentry: entry => names.push(entry.path) });

    return names;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

const isGzipped = (buffer: Buffer): boolean =>
  buffer.subarray(0, 2).equals(Buffer.from([0x1f, 0x8b]));

// Vitest's ESM interop differs from the CommonJS loader `nx g` uses, so this runs the generator
// in a plain Node process through Nx's own loader.
const script = `
const { loadTsFile } = require('nx/src/plugins/js/utils/register');
const { createTreeWithEmptyWorkspace } = require('@nx/devkit/testing');
const { fileArchiveGenerator } = loadTsFile(process.argv[1]);
const tree = createTreeWithEmptyWorkspace();
tree.write('dist/web/index.html', '<html></html>');
fileArchiveGenerator(tree, { source: 'dist/web' }).then(async task => {
  // Nx calls whatever a generator returns once the files are written.
  if (task) await task();
  process.stdout.write('\\nwritten:' + tree.exists('dist/web/web.zip'));
});
`;

function run(
  tree: Tree,
  options: Partial<FileArchiveGeneratorOptions> & { source: string }
): Promise<void> {
  return fileArchiveGenerator(tree, options);
}

describe('fileArchiveGenerator', () => {
  let tree: Tree;
  let warn: MockInstance;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    tree.write('dist/web/index.html', '<html></html>');
    tree.write('dist/web/assets/logo.svg', '<svg></svg>');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('output location', () => {
    it('defaults the archive into the source directory as `<basename>.zip`', async () => {
      await run(tree, { source: 'dist/web' });

      expect(tree.exists('dist/web/web.zip')).toBe(true);
    });

    it('honours an explicit `destination`', async () => {
      await run(tree, { source: 'dist/web', destination: 'dist/archives' });

      expect(tree.exists('dist/archives/web.zip')).toBe(true);
    });

    it('honours an explicit `filename`', async () => {
      await run(tree, { source: 'dist/web', filename: 'build.zip' });

      expect(tree.exists('dist/web/build.zip')).toBe(true);
    });

    it.each([{ destination: '..' }, { filename: '../../../outside.zip' }])(
      'rejects %j, which would write outside the workspace',
      async output => {
        await expect(run(tree, { source: 'dist/web', ...output })).rejects.toThrow(
          'Cannot write the archive outside the workspace'
        );
      }
    );

    it('writes into the workspace root when it is the destination', async () => {
      await run(tree, { source: 'dist/web', destination: '.' });

      expect(tree.exists('web.zip')).toBe(true);
    });

    it('normalizes an OS-native (backslash) `source` before computing entry names', async () => {
      await run(tree, { source: 'dist\\web' });

      expect(extractZipEntries(tree.read('dist/web/web.zip') as Buffer)).toEqual({
        'index.html': '<html></html>',
        'assets/logo.svg': '<svg></svg>'
      });
    });
  });

  describe('archive contents', () => {
    it('includes every file under source, preserving nested structure', async () => {
      await run(tree, { source: 'dist/web' });

      expect(extractZipEntries(tree.read('dist/web/web.zip') as Buffer)).toEqual({
        'index.html': '<html></html>',
        'assets/logo.svg': '<svg></svg>'
      });
    });

    it('produces an uncompressed tar for `format: tar`', async () => {
      await run(tree, { source: 'dist/web', format: 'tar' });

      const buffer = tree.read('dist/web/web.tar') as Buffer;
      expect(isGzipped(buffer)).toBe(false);
      expect(await listTarEntryNames(buffer)).toEqual(
        expect.arrayContaining(['index.html', 'assets/logo.svg'])
      );
    });
  });

  describe('guard conditions', () => {
    it.each(['.', './', '..'])('rejects %j, which is not a subfolder', async source => {
      await expect(run(tree, { source })).rejects.toThrow('Cannot archive the workspace root or');
    });

    it('warns and skips when the source directory has no files', async () => {
      tree.delete('dist/web/index.html');
      tree.delete('dist/web/assets/logo.svg');

      await run(tree, { source: 'dist/web' });

      expect(tree.exists('dist/web/web.zip')).toBe(false);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('No files found'));
    });

    it('warns and leaves an existing archive untouched without `--overwrite`', async () => {
      tree.write('dist/web/web.zip', 'stale archive bytes');

      await run(tree, { source: 'dist/web' });

      expect(tree.read('dist/web/web.zip', 'utf-8')).toBe('stale archive bytes');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('already exists'));
    });

    it('replaces an existing archive when `--overwrite` is set', async () => {
      tree.write('dist/web/web.zip', 'stale archive bytes');

      await run(tree, { source: 'dist/web', overwrite: true });

      expect(tree.read('dist/web/web.zip', 'utf-8')).not.toBe('stale archive bytes');
      expect(extractZipEntries(tree.read('dist/web/web.zip') as Buffer)).toEqual({
        'index.html': '<html></html>',
        'assets/logo.svg': '<svg></svg>'
      });
    });

    it('reports "already exists" rather than "no files found" when the only file under source is the archive itself', async () => {
      tree.delete('dist/web/index.html');
      tree.delete('dist/web/assets/logo.svg');
      tree.write('dist/web/web.zip', 'stale archive bytes');

      await run(tree, { source: 'dist/web' });

      expect(tree.read('dist/web/web.zip', 'utf-8')).toBe('stale archive bytes');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('already exists'));
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('No files found'));
    });
  });

  it('has a strict schema, so the CLI rejects an unlisted option', () => {
    expect(schema.additionalProperties).toBe(false);
  });

  describe('under the Nx CLI loader', () => {
    it('writes an archive', { timeout: 60_000 }, async () => {
      const generatorPath = join(import.meta.dirname, 'generator.ts');

      const { stdout } = await promisify(execFile)(
        process.execPath,
        ['-e', script, generatorPath],
        {
          cwd: workspaceRoot
        }
      );

      expect(stdout).toContain('written:true');
    });
  });
});
