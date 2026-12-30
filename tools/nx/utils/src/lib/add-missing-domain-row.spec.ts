import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import * as devkit from '@nx/devkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi, type MockInstance } from 'vitest';
import { addMissingDomainRow, DEP_CONSTRAINTS_PATH } from './add-missing-domain-row';

const SHARED_ROW = `{ sourceTag: 'domain:shared', onlyDependOnLibsWithTags: ['domain:shared'] }`;
const PLATFORM_ROW = `{ sourceTag: 'platform:shared', onlyDependOnLibsWithTags: ['platform:shared'] }`;

const source = (...elements: string[]) =>
  `export const DEP_CONSTRAINTS = [\n  ${elements.join(',\n  ')}\n];\n`;

describe('addMissingDomainRow', () => {
  let tree: Tree;
  let loggerInfo: MockInstance;

  const writeRows = (...elements: string[]) =>
    tree.write(DEP_CONSTRAINTS_PATH, source(...elements));

  const readRows = () => tree.read(DEP_CONSTRAINTS_PATH, 'utf-8');

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    loggerInfo = vi.spyOn(devkit.logger, 'info').mockImplementation(() => undefined);
    writeRows(SHARED_ROW, PLATFORM_ROW);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('a missing row', () => {
    it('adds the first element to an empty array without leaving a hole', () => {
      tree.write(DEP_CONSTRAINTS_PATH, 'export const DEP_CONSTRAINTS = [];\n');

      addMissingDomainRow(tree, 'billing');

      expect(readRows()).toBe(
        "export const DEP_CONSTRAINTS = [\n  ...domainFamilyRows('billing')];\n"
      );
    });

    it('adds a call for a new domain after the last element, and logs it', () => {
      addMissingDomainRow(tree, 'billing');

      expect(readRows()).toBe(source(SHARED_ROW, PLATFORM_ROW, `...domainFamilyRows('billing')`));
      expect(loggerInfo).toHaveBeenCalledWith(
        expect.stringContaining("Added `...domainFamilyRows('billing')`")
      );
    });

    it('keeps the domain rows together', () => {
      writeRows(SHARED_ROW, `...domainFamilyRows('games')`, PLATFORM_ROW);

      addMissingDomainRow(tree, 'billing');

      expect(readRows()).toBe(
        source(
          SHARED_ROW,
          `...domainFamilyRows('games')`,
          `...domainFamilyRows('billing')`,
          PLATFORM_ROW
        )
      );
    });

    it('adds a call for a subdomain of a new domain, listing every level', () => {
      addMissingDomainRow(tree, 'billing/checkout/express');

      expect(readRows()).toContain(
        `...domainFamilyRows('billing', 'checkout', 'checkout/express')`
      );
    });

    it('extends the call of a domain with every missing level, and logs them', () => {
      writeRows(SHARED_ROW, `...domainFamilyRows('billing', 'invoices')`);

      addMissingDomainRow(tree, 'billing/checkout/express');

      expect(readRows()).toBe(
        source(
          SHARED_ROW,
          `...domainFamilyRows('billing', 'invoices', 'checkout', 'checkout/express')`
        )
      );
      expect(loggerInfo).toHaveBeenCalledWith(
        expect.stringContaining(
          "Added 'checkout', 'checkout/express' to `domainFamilyRows('billing', ...)`"
        )
      );
    });

    it('extends a call written over several lines', () => {
      writeRows(SHARED_ROW, `...domainFamilyRows(\n    'billing',\n    'invoices',\n  )`);

      addMissingDomainRow(tree, 'billing/checkout');

      expect(readRows()).toContain(`'invoices', 'checkout',\n  )`);
    });

    it('does not take the row of a domain spelled with a hyphen for a subdomain', () => {
      writeRows(SHARED_ROW, `...domainFamilyRows('gaming-collection')`);

      addMissingDomainRow(tree, 'gaming/collection');

      expect(readRows()).toContain(`...domainFamilyRows('gaming', 'collection')`);
    });
  });

  describe('an existing row', () => {
    it.each(['shared', 'billing', 'billing/checkout'])('leaves the file alone for %s', domain => {
      writeRows(SHARED_ROW, `...domainFamilyRows('billing', 'checkout')`);
      const before = readRows();

      addMissingDomainRow(tree, domain);

      expect(readRows()).toBe(before);
      expect(loggerInfo).not.toHaveBeenCalled();
    });

    it('accepts a hand-written row', () => {
      writeRows(`{ sourceTag: 'domain:billing', onlyDependOnLibsWithTags: ['domain:billing'] }`);
      const before = readRows();

      addMissingDomainRow(tree, 'billing');

      expect(readRows()).toBe(before);
    });
  });

  describe('the workspace constraints file', () => {
    const workspaceSource = readFileSync(join(__dirname, 'dep-constraints-const.mts'), 'utf-8');

    beforeEach(() => {
      tree.write(DEP_CONSTRAINTS_PATH, workspaceSource);
    });

    it.each(['shared', 'gaming-collection'])('finds the row of %s', domain => {
      addMissingDomainRow(tree, domain);

      expect(readRows()).toBe(workspaceSource);
    });

    it('extends a call it holds', () => {
      addMissingDomainRow(tree, 'gaming-collection/made-up');

      // Matched loosely, since the workspace may list real subdomains too.
      expect(readRows()).toMatch(/domainFamilyRows\('gaming-collection',[^)]*'made-up'\)/);
    });
  });

  describe('rejection', () => {
    it.each([
      ['no call', SHARED_ROW],
      ['a call for the domain', `...domainFamilyRows('billing')`]
    ])('rejects a hand-written row between the levels, with %s', (_, element) => {
      writeRows(
        element,
        `{ sourceTag: 'domain:billing/checkout', onlyDependOnLibsWithTags: ['domain:billing'] }`
      );
      const before = readRows();

      expect(() => addMissingDomainRow(tree, 'billing/checkout/express')).toThrow(
        'Replace the hand-written `domain:billing/checkout` row'
      );
      expect(readRows()).toBe(before);
    });

    it('rejects a subdomain whose domain has a hand-written row', () => {
      writeRows(`{ sourceTag: 'domain:billing', onlyDependOnLibsWithTags: ['domain:billing'] }`);

      expect(() => addMissingDomainRow(tree, 'billing/checkout')).toThrow(
        'Replace the hand-written `domain:billing` row'
      );
    });

    it('rejects a subdomain row that leaves out a domain above it', () => {
      writeRows(
        `{ sourceTag: 'domain:billing/checkout', onlyDependOnLibsWithTags: ['domain:shared'] }`
      );

      expect(() => addMissingDomainRow(tree, 'billing/checkout')).toThrow(
        'The `domain:billing/checkout` row does not allow `domain:billing`'
      );
    });

    it('points a `shared` subdomain to `--group`', () => {
      expect(() => addMissingDomainRow(tree, 'shared/angular/logging')).toThrow(
        'Use `--domain=shared --group=angular/logging`'
      );
    });

    it('rejects a missing file', () => {
      tree.delete(DEP_CONSTRAINTS_PATH);

      expect(() => addMissingDomainRow(tree, 'billing')).toThrow('was not found');
    });

    it('rejects a file without the `DEP_CONSTRAINTS` array', () => {
      tree.write(DEP_CONSTRAINTS_PATH, 'export const OTHER = [];\n');

      expect(() => addMissingDomainRow(tree, 'billing')).toThrow('No `DEP_CONSTRAINTS` array');
    });

    it('rejects a call it cannot read', () => {
      writeRows(`...domainFamilyRows(DOMAIN)`);

      expect(() => addMissingDomainRow(tree, 'billing')).toThrow('only string literals');
    });
  });
});
