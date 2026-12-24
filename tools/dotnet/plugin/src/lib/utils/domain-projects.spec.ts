import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration } from '@nx/devkit';
import { findBackendHosts, findDomainApiLibs, findTypesLib } from './domain-projects';

describe('domain-projects', () => {
  let tree: Tree;

  const add = (name: string, root: string, tags: string[], targets?: Record<string, object>) =>
    addProjectConfiguration(tree, name, { root, tags, targets });

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
  });

  describe('findBackendHosts', () => {
    beforeEach(() => {
      add('shop-api', 'apps/shop/api', ['type:app', 'platform:backend', 'app:shop']);
      add('blog-api', 'apps/blog/api', ['type:app', 'platform:backend', 'app:blog']);
      add('shop-core', 'apps/shop/core', ['type:app', 'platform:frontend', 'app:shop']);
    });

    it('lists every backend app without `app`', () => {
      expect(findBackendHosts(tree)).toEqual(['blog-api', 'shop-api']);
    });

    it("lists only the app's backend projects with `app`", () => {
      expect(findBackendHosts(tree, 'shop')).toEqual(['shop-api']);
    });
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
  });

  describe('findTypesLib', () => {
    const tags = ['type:types', 'platform:frontend', 'domain:billing'];

    it('finds a lib with a `typesgen` target wherever it sits', () => {
      add('contracts', 'libs/elsewhere', tags, { typesgen: {} });

      expect(findTypesLib(tree, { domain: 'billing' })?.name).toBe('contracts');
    });

    it('finds a lib at the folder the generator writes to', () => {
      add('billing-types', 'libs/billing/types', tags);

      expect(findTypesLib(tree, { domain: 'billing' })?.name).toBe('billing-types');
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
