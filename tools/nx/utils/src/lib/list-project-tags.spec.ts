import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { listProjectTags } from './list-project-tags.mjs';

describe('listProjectTags', () => {
  let root: string;

  const write = (path: string, content: object) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), JSON.stringify(content));
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'list-project-tags-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('lists the tags of projects under apps, libs and tools', () => {
    write('apps/shop/web/project.json', { tags: ['domain:cart'] });
    write('libs/billing/ui/project.json', { tags: ['domain:billing', 'type:ui'] });
    write('tools/x/package.json', { nx: { tags: ['type:utils'] } });

    expect(listProjectTags(root).sort()).toEqual([
      'domain:billing',
      'domain:cart',
      'type:ui',
      'type:utils'
    ]);
  });

  it('leaves out installed packages', () => {
    write('tools/x/node_modules/dep/project.json', { tags: ['domain:installed'] });

    expect(listProjectTags(root)).toEqual([]);
  });

  it('reads a project file with comments, as Nx does', () => {
    mkdirSync(join(root, 'libs/a'), { recursive: true });
    writeFileSync(join(root, 'libs/a/project.json'), '{ /* why */ "tags": ["domain:cart"], }');

    expect(listProjectTags(root)).toEqual(['domain:cart']);
  });

  it('accepts a project file with no tags', () => {
    write('libs/a/package.json', { name: 'a' });

    expect(listProjectTags(root)).toEqual([]);
  });
});
