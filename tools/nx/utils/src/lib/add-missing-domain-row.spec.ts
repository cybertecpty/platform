import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import * as devkit from '@nx/devkit';
import { readJson, writeJson, type Tree } from '@nx/devkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi, type MockInstance } from 'vitest';
import { addMissingDomainRow, DOMAIN_FAMILIES_PATH } from './add-missing-domain-row';

describe('addMissingDomainRow', () => {
  let tree: Tree;
  let loggerInfo: MockInstance;

  const writeFamilies = (domains: Record<string, string[]>) =>
    writeJson(tree, DOMAIN_FAMILIES_PATH, { domains });

  const readFamilies = () =>
    readJson<{ domains: Record<string, string[]> }>(tree, DOMAIN_FAMILIES_PATH).domains;

  const readSource = () => tree.read(DOMAIN_FAMILIES_PATH, 'utf-8');

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    loggerInfo = vi.spyOn(devkit.logger, 'info').mockImplementation(() => undefined);
    writeFamilies({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds a new domain, and logs it', () => {
    addMissingDomainRow(tree, 'billing');

    expect(readFamilies()).toEqual({ billing: [] });
    expect(loggerInfo).toHaveBeenCalledWith(expect.stringContaining('Added `domain:billing`'));
  });

  it('adds a subdomain of a new domain, listing every level', () => {
    addMissingDomainRow(tree, 'billing/checkout/express');

    expect(readFamilies()).toEqual({ billing: ['checkout', 'checkout/express'] });
  });

  it('adds every missing level to a listed domain, and logs them', () => {
    writeFamilies({ billing: ['invoices'] });

    addMissingDomainRow(tree, 'billing/checkout/express');

    expect(readFamilies()).toEqual({ billing: ['invoices', 'checkout', 'checkout/express'] });
    expect(loggerInfo).toHaveBeenCalledWith(
      expect.stringContaining('Added `domain:billing/checkout`, `domain:billing/checkout/express`')
    );
  });

  it('adds a domain named `default` under `domains`', () => {
    addMissingDomainRow(tree, 'default');

    expect(readFamilies()).toEqual({ default: [] });
  });

  it('takes a domain named like an object member for a new one', () => {
    addMissingDomainRow(tree, 'constructor');

    expect(readFamilies()).toEqual({ constructor: [] });
  });

  it.each(['shared', 'billing', 'billing/checkout'])('leaves the file alone for %s', domain => {
    writeFamilies({ billing: ['checkout'] });
    const before = readSource();

    addMissingDomainRow(tree, domain);

    expect(readSource()).toBe(before);
    expect(loggerInfo).not.toHaveBeenCalled();
  });

  it('reads the workspace file', () => {
    tree.write(
      DOMAIN_FAMILIES_PATH,
      readFileSync(join(__dirname, 'domain-families.json'), 'utf-8')
    );
    const before = readSource();

    addMissingDomainRow(tree, 'gaming-collection');

    expect(readSource()).toBe(before);
  });

  it('points a `shared` subdomain to `--group`', () => {
    expect(() => addMissingDomainRow(tree, 'shared/angular/logging')).toThrow(
      'Use `--domain=shared --group=angular/logging`'
    );
  });

  it('rejects a malformed domain', () => {
    expect(() => addMissingDomainRow(tree, 'Billing')).toThrow('`domain` segment "Billing"');
  });

  it('rejects a missing file', () => {
    tree.delete(DOMAIN_FAMILIES_PATH);

    expect(() => addMissingDomainRow(tree, 'billing')).toThrow('was not found');
  });
});
