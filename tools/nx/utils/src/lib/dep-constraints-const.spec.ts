import { createProjectNodeFixture } from '@cybertecpty/nx-testing';
import { checkDepConstraints, isSingleSrcTagConstraint } from './dep-constraints';
import { DEP_CONSTRAINTS } from './dep-constraints-const.mjs';

const ANGULAR_HTTP_ENTRY_POINT = '@angular/common/http';

const findRow = (sourceTag: string) =>
  DEP_CONSTRAINTS.find(
    constraint => isSingleSrcTagConstraint(constraint) && constraint.sourceTag === sourceTag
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
