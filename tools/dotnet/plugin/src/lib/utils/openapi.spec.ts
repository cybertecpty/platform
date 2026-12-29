import type { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { projectOpenApiDocument } from './openapi';

describe('projectOpenApiDocument', () => {
  let tree: Tree;

  const project = { root: 'apps/shop/api' };

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
  });

  it("names the domain's document after the `.csproj` and the domain", () => {
    expect(projectOpenApiDocument(tree, project, 'billing')).toBe('ShopApi_billing.json');
  });

  it('names the document after the `.csproj` alone when there is no domain', () => {
    expect(projectOpenApiDocument(tree, project, undefined)).toBe('ShopApi.json');
  });

  it('throws when the project has no `.csproj`', () => {
    expect(() => projectOpenApiDocument(tree, { root: 'apps/blog/api' }, 'billing')).toThrow(
      'No .csproj in apps/blog/api.'
    );
  });
});
