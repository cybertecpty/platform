import { workspaceRoot } from '@nx/devkit';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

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

describe('fileArchiveGenerator under the Nx CLI loader', () => {
  it('writes an archive', { timeout: 60_000 }, async () => {
    const generatorPath = join(import.meta.dirname, 'generator.ts');

    const { stdout } = await promisify(execFile)(process.execPath, ['-e', script, generatorPath], {
      cwd: workspaceRoot
    });

    expect(stdout).toContain('written:true');
  });
});
