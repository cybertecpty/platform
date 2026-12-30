import { addProjectConfiguration } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import {
  doesProjectBelongToDomain,
  domainPathToName,
  domainTag,
  findDomainProjectsOfType,
  findProjectsBelongingToDomain,
  getProjectDomain,
  listDomainLevels,
  normalizeDomainPath,
  splitDomainPath
} from './project-domains';

describe('doesProjectBelongToDomain', () => {
  const project = { root: 'libs/x', tags: ['domain:billing/checkout'] };

  it('matches a subdomain path to its tag', () => {
    expect(doesProjectBelongToDomain(project, 'billing/checkout')).toBe(true);
  });

  it('returns false for another domain', () => {
    expect(doesProjectBelongToDomain(project, 'billing')).toBe(false);
  });

  it('returns false for the domain spelled with a hyphen', () => {
    expect(doesProjectBelongToDomain(project, 'billing-checkout')).toBe(false);
  });

  it('throws for a malformed domain', () => {
    expect(() => doesProjectBelongToDomain(project, 'Billing')).toThrow(
      '`domain` segment "Billing"'
    );
  });
});

describe('domainTag', () => {
  it('returns the `domain:` tag', () => {
    expect(domainTag('billing')).toBe('domain:billing');
  });

  it("keeps the `/` of a subdomain's path", () => {
    expect(domainTag('billing/checkout')).toBe('domain:billing/checkout');
  });

  it('throws for a malformed domain', () => {
    expect(() => domainTag('billing//checkout')).toThrow('`domain` segment ""');
  });
});

describe('domainPathToName', () => {
  it('leaves a domain with no subdomains unchanged', () => {
    expect(domainPathToName('billing')).toBe('billing');
  });

  it('replaces subdomain slashes with hyphens', () => {
    expect(domainPathToName('billing/checkout')).toBe('billing-checkout');
  });

  it('replaces every slash when there are multiple subdomains', () => {
    expect(domainPathToName('billing/checkout/refunds')).toBe('billing-checkout-refunds');
  });

  it('throws for a leading slash', () => {
    expect(() => domainPathToName('/billing')).toThrow(
      '`domain` segment "" must be lowercase alphanumeric words joined by single hyphens.'
    );
  });

  it('throws for a trailing slash', () => {
    expect(() => domainPathToName('billing/')).toThrow(
      '`domain` segment "" must be lowercase alphanumeric words joined by single hyphens.'
    );
  });

  it('throws for a doubled slash', () => {
    expect(() => domainPathToName('billing//checkout')).toThrow(
      '`domain` segment "" must be lowercase alphanumeric words joined by single hyphens.'
    );
  });

  it('throws for an uppercase segment', () => {
    expect(() => domainPathToName('Billing')).toThrow(
      '`domain` segment "Billing" must be lowercase alphanumeric words joined by single hyphens.'
    );
  });
});

describe('splitDomainPath', () => {
  it('returns a single-element array for a domain with no subdomains', () => {
    expect(splitDomainPath('billing')).toEqual(['billing']);
  });

  it('splits a multi-segment domain on slashes', () => {
    expect(splitDomainPath('billing/checkout')).toEqual(['billing', 'checkout']);
  });

  it('throws for a segment that fails path-segment validation', () => {
    expect(() => splitDomainPath('billing/Checkout')).toThrow(
      '`domain` segment "Checkout" must be lowercase alphanumeric words joined by single hyphens.'
    );
  });
});

describe('listDomainLevels', () => {
  it('returns only the domain when it has no subdomains', () => {
    expect(listDomainLevels('billing')).toEqual(['billing']);
  });

  it('lists each level from the top domain down', () => {
    expect(listDomainLevels('billing/checkout/express')).toEqual([
      'billing',
      'billing/checkout',
      'billing/checkout/express'
    ]);
  });

  it('throws for a malformed segment', () => {
    expect(() => listDomainLevels('billing/Checkout')).toThrow('`domain` segment "Checkout"');
  });
});

describe('normalizeDomainPath', () => {
  it('has no domain for a tools project, even when given one', () => {
    expect(
      normalizeDomainPath({ domain: 'billing', platform: 'tools', type: 'utils' })
    ).toBeUndefined();
  });

  it('returns the given domain', () => {
    expect(
      normalizeDomainPath({ domain: 'billing/checkout', platform: 'backend', type: 'api' })
    ).toBe('billing/checkout');
  });

  it('defaults a library to the shared domain', () => {
    expect(normalizeDomainPath({ platform: 'frontend', type: 'ui' })).toBe('shared');
  });

  it('leaves an app without a domain', () => {
    expect(normalizeDomainPath({ platform: 'frontend', type: 'app' })).toBeUndefined();
  });
});

describe('finding the projects of a domain', () => {
  function createDomainTreeFixture() {
    const tree = createTreeWithEmptyWorkspace();
    const add = (name: string, tags: string[]) =>
      addProjectConfiguration(tree, name, { root: `libs/${name}`, tags });

    add('billing-api', ['type:api', 'domain:billing']);
    add('billing-ui', ['type:ui', 'domain:billing']);
    add('billing-checkout-api', ['type:api', 'domain:billing/checkout']);
    add('hyphenated-api', ['type:api', 'domain:billing-checkout']);
    add('shared-utils', ['type:utils']);

    return tree;
  }

  const names = (projects: Map<string, unknown>) => [...projects.keys()].sort();

  it('lists every project of the domain', () => {
    const projects = findProjectsBelongingToDomain(createDomainTreeFixture(), 'billing');

    expect(names(projects)).toEqual(['billing-api', 'billing-ui']);
  });

  it('matches a subdomain path', () => {
    const projects = findProjectsBelongingToDomain(createDomainTreeFixture(), 'billing/checkout');

    expect(names(projects)).toEqual(['billing-checkout-api']);
  });

  it('keeps a domain spelled with a hyphen apart from the subdomain', () => {
    const tree = createDomainTreeFixture();

    expect(names(findDomainProjectsOfType(tree, 'billing/checkout', 'api'))).toEqual([
      'billing-checkout-api'
    ]);
    expect(names(findDomainProjectsOfType(tree, 'billing-checkout', 'api'))).toEqual([
      'hyphenated-api'
    ]);
  });

  it('keeps only the projects of the given type', () => {
    const projects = findDomainProjectsOfType(createDomainTreeFixture(), 'billing', 'api');

    expect(names(projects)).toEqual(['billing-api']);
  });

  it('lists nothing for a domain with no projects', () => {
    expect(findDomainProjectsOfType(createDomainTreeFixture(), 'catalog', 'api').size).toBe(0);
  });
});

describe('getProjectDomain', () => {
  const tagged = { name: 'billing-api', root: 'libs/x', tags: ['type:api', 'domain:billing'] };
  const untagged = { name: 'shared-utils', root: 'libs/x', tags: ['type:utils'] };

  it("returns the value of the project's domain tag", () => {
    expect(getProjectDomain(tagged)).toBe('billing');
    expect(getProjectDomain(tagged, { assert: true })).toBe('billing');
  });

  it('returns nothing for a project with no domain', () => {
    expect(getProjectDomain(untagged)).toBeUndefined();
  });

  it('throws for a project with no domain when asked to assert one', () => {
    expect(() => getProjectDomain(untagged, { assert: true })).toThrow(
      'Expected project "shared-utils" to be assigned to a domain'
    );
  });
});
