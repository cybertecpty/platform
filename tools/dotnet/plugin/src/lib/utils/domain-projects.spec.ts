import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration } from '@nx/devkit';
import { findDomainApiLibs, findTypesLib } from './domain-projects';

describe('domain-projects', () => {
  let tree: Tree;

  const add = (name: string, root: string, tags: string[], targets?: Record<string, object>) =>
    addProjectConfiguration(tree, name, { root, tags, targets });

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
  });

  describe('findDomainApiLibs', () => {
    it('lists the backend api libs of the domain that the app may use', () => {
      add('billing-api', 'libs/billing/api', [
        'type:api',
        'platform:backend',
        'domain:billing',
        'app:any'
      ]);
      add('billing-tax-api', 'apps/shop/billing/tax/api', [
        'type:api',
        'platform:backend',
        'domain:billing',
        'app:shop'
      ]);
      add('billing-blog-api', 'apps/blog/billing/api', [
        'type:api',
        'platform:backend',
        'domain:billing',
        'app:blog'
      ]);
      add('billing-services', 'libs/billing/services', [
        'type:services',
        'platform:backend',
        'domain:billing'
      ]);

      expect(findDomainApiLibs(tree, { domain: 'billing', app: 'shop' })).toEqual([
        'billing-api',
        'billing-tax-api'
      ]);
      expect(findDomainApiLibs(tree, { domain: 'billing' })).toEqual(['billing-api']);
    });

    it('matches a subdomain path to its hyphenated tag', () => {
      add('billing-tax-api', 'libs/billing/tax/api', [
        'type:api',
        'platform:backend',
        'domain:billing-tax'
      ]);

      expect(findDomainApiLibs(tree, { domain: 'billing/tax' })).toEqual(['billing-tax-api']);
    });
  });

  describe('findTypesLib', () => {
    const tags = ['type:types', 'platform:shared', 'domain:billing'];

    it('finds a lib with a `typesgen` target wherever it sits', () => {
      add('contracts', 'libs/elsewhere', tags, { typesgen: {} });

      expect(findTypesLib(tree, { domain: 'billing' })?.name).toBe('contracts');
    });

    it('finds a lib at the folder the generator writes to', () => {
      add('billing-types', 'libs/billing/types', tags);

      expect(findTypesLib(tree, { domain: 'billing' })?.name).toBe('billing-types');
    });

    it("ignores the workspace's own types lib for the `shared` domain", () => {
      add('types', 'libs/shared/types', ['type:types', 'platform:shared', 'domain:shared']);

      expect(findTypesLib(tree, { domain: 'shared' })).toBeUndefined();
    });

    it('counts a lib any app may use as belonging to none', () => {
      add('billing-types', 'libs/billing/types', [...tags, 'app:any']);

      expect(findTypesLib(tree, { domain: 'billing' })?.name).toBe('billing-types');
    });

    it('ignores a hand-written types lib elsewhere', () => {
      add('billing-money-types', 'libs/billing/money/types', tags);

      expect(findTypesLib(tree, { domain: 'billing' })).toBeUndefined();
    });

    it("ignores another app's types lib", () => {
      add('billing-types', 'apps/blog/billing/types', [...tags, 'app:blog'], { typesgen: {} });

      expect(findTypesLib(tree, { domain: 'billing', app: 'shop' })).toBeUndefined();
    });
  });
});
