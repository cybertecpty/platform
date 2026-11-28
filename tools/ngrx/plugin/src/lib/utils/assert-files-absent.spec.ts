import type { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { assertFilesAbsent } from './assert-files-absent';

const DIR = 'libs/demo/src/lib/stores';

describe('assertFilesAbsent', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
  });

  it('does nothing when neither file exists', () => {
    expect(() => assertFilesAbsent(tree, DIR, 'book-search-store')).not.toThrow();
  });

  it('does nothing when only other files exist in the directory', () => {
    tree.write(`${DIR}/other-store.ts`, '');

    expect(() => assertFilesAbsent(tree, DIR, 'book-search-store')).not.toThrow();
  });

  it('throws naming the file when it exists', () => {
    tree.write(`${DIR}/book-search-store.ts`, '');

    expect(() => assertFilesAbsent(tree, DIR, 'book-search-store')).toThrow(
      `${DIR}/book-search-store.ts already exist.`
    );
  });

  it('throws naming the spec when only the spec exists', () => {
    tree.write(`${DIR}/book-search-store.spec.ts`, '');

    expect(() => assertFilesAbsent(tree, DIR, 'book-search-store')).toThrow(
      `${DIR}/book-search-store.spec.ts already exist.`
    );
  });

  it('names both files when both exist', () => {
    tree.write(`${DIR}/book-search-store.ts`, '');
    tree.write(`${DIR}/book-search-store.spec.ts`, '');

    expect(() => assertFilesAbsent(tree, DIR, 'book-search-store')).toThrow(
      `${DIR}/book-search-store.ts and ${DIR}/book-search-store.spec.ts already exist.`
    );
  });
});
