import { createProjectNodeFixture } from '@cybertecpty/nx-testing';
import { checkDepConstraints, isSingleSrcTagConstraint } from './dep-constraints';
import { DEP_CONSTRAINTS, domainFamilyRows } from './dep-constraints-const.mjs';

const ANGULAR_HTTP_ENTRY_POINT = '@angular/common/http';

const findRow = (sourceTag: string) =>
  DEP_CONSTRAINTS.find(
    constraint => isSingleSrcTagConstraint(constraint) && constraint.sourceTag === sourceTag
  );

// For the specs with made-up domains. A real domain of the same name would add a second row for its
// tag, and every row has to pass.
const ROWS_WITHOUT_PRODUCT_DOMAINS = DEP_CONSTRAINTS.filter(
  row =>
    !isSingleSrcTagConstraint(row) ||
    row.sourceTag === 'domain:shared' ||
    !row.sourceTag.startsWith('domain:')
);

describe('dep-constraints-const', () => {
  describe('the `app:` rows', () => {
    const collectionLib = createProjectNodeFixture({
      name: 'gaming-collection-types',
      tags: ['app:gamers-source', 'domain:gaming-collection', 'platform:frontend', 'type:types']
    });
    const createApp = (app: string) =>
      createProjectNodeFixture({
        name: app,
        tags: [`app:${app}`, 'platform:frontend', 'type:app']
      });

    it('lets an app depend on a lib tagged for it', () => {
      expect(
        checkDepConstraints(createApp('gamers-source'), collectionLib, DEP_CONSTRAINTS)
      ).toEqual([]);
    });

    it('stops an app depending on a lib tagged only for another app', () => {
      expect(
        checkDepConstraints(createApp('cybertec-io'), collectionLib, DEP_CONSTRAINTS)
      ).toHaveLength(1);
    });

    it.each(['cybertec-io', 'gamers-source'])('lets %s depend on a shared lib', app => {
      const sharedLib = createProjectNodeFixture({
        name: 'utils',
        tags: ['domain:shared', 'platform:shared', 'type:utils']
      });

      expect(checkDepConstraints(createApp(app), sharedLib, DEP_CONSTRAINTS)).toEqual([]);
    });
  });

  describe('`app:any`, a product-domain lib under `libs`', () => {
    const anyLib = createProjectNodeFixture({
      name: 'games-types',
      tags: ['app:any', 'domain:games', 'platform:frontend', 'type:types']
    });
    const appRows = DEP_CONSTRAINTS.filter(isSingleSrcTagConstraint).filter(row =>
      row.sourceTag.startsWith('app:')
    );

    it.each(appRows)('is allowed by the $sourceTag row', row => {
      expect(row.onlyDependOnLibsWithTags).toContain('app:any');
    });

    it.each(['cybertec-io', 'gamers-source'])('lets %s depend on it', app => {
      const appProject = createProjectNodeFixture({
        name: app,
        tags: [`app:${app}`, 'platform:frontend', 'type:app']
      });

      expect(checkDepConstraints(appProject, anyLib, DEP_CONSTRAINTS)).toEqual([]);
    });

    it.each(['app:any', 'domain:shared'])('lets it depend on a %s lib', scope => {
      const target = createProjectNodeFixture({
        name: 'target',
        tags: [scope, 'platform:shared', 'type:types']
      });

      expect(checkDepConstraints(anyLib, target, ROWS_WITHOUT_PRODUCT_DOMAINS)).toEqual([]);
    });

    it('stops it depending on an app-owned lib', () => {
      const ownedLib = createProjectNodeFixture({
        name: 'owned-types',
        tags: ['app:gamers-source', 'domain:games', 'platform:frontend', 'type:types']
      });

      expect(checkDepConstraints(anyLib, ownedLib, ROWS_WITHOUT_PRODUCT_DOMAINS)).toEqual([
        expect.stringContaining('tagged with "app:any" can only depend')
      ]);
    });
  });

  describe('a domain family', () => {
    const constraints = [
      ...ROWS_WITHOUT_PRODUCT_DOMAINS,
      ...domainFamilyRows('billing', 'checkout', 'checkout/express', 'invoices'),
      // An unrelated domain, spelled like the `billing/checkout` subdomain.
      ...domainFamilyRows('billing-checkout')
    ];
    const createLib = (domain: string) =>
      createProjectNodeFixture({
        name: `${domain}-types`,
        tags: ['app:any', `domain:${domain}`, 'platform:shared', 'type:types']
      });
    const check = (source: string, target: string) =>
      checkDepConstraints(createLib(source), createLib(target), constraints);

    it.each([
      ['billing/checkout', 'billing'],
      ['billing/checkout/express', 'billing/checkout'],
      ['billing/checkout/express', 'billing'],
      ['billing/checkout', 'billing/checkout'],
      ['billing/checkout', 'shared']
    ])('lets %s depend on %s', (source, target) => {
      expect(check(source, target)).toEqual([]);
    });

    it('rejects a nested subdomain whose parent is not listed', () => {
      expect(() => domainFamilyRows('billing', 'checkout/express')).toThrow(
        "lists 'checkout/express' without 'checkout'"
      );
    });

    // `billing-reports` shares the prefix but is not listed, so it is a domain of its own.
    it.each([
      ['billing', 'billing/checkout'],
      ['billing/checkout', 'billing/checkout/express'],
      ['billing/checkout', 'billing/invoices'],
      ['billing/checkout', 'billing-checkout'],
      ['billing-checkout', 'billing/checkout'],
      ['billing-checkout', 'billing'],
      ['billing/checkout', 'gaming-collection'],
      ['billing/checkout', 'billing-reports']
    ])('stops %s depending on %s', (source, target) => {
      expect(check(source, target)).toEqual([
        expect.stringContaining(`tagged with "domain:${source}" can only`)
      ]);
    });
  });

  describe('the Angular HTTP entry point ban', () => {
    // `findRow` matches only a row on the bare tag, which binds a lib of every scope, so a
    // `platform:shared` util is covered too.
    it.each(['type:ui', 'type:utils', 'type:types'])(
      'bans the Angular HTTP entry point on the bare %s row',
      sourceTag => {
        expect(findRow(sourceTag)?.bannedExternalImports).toContain(ANGULAR_HTTP_ENTRY_POINT);
      }
    );

    // `type:testing` libs may build an `HttpClient` stub, and `type:data-access` is where the
    // transport belongs.
    it.each(['type:testing', 'type:data-access'])('is not on the %s row', sourceTag => {
      const row = findRow(sourceTag);

      expect(row).toBeDefined();
      expect(row?.bannedExternalImports ?? []).not.toContain(ANGULAR_HTTP_ENTRY_POINT);
    });
  });
});
