import {
  doesProjectBelongToDomain,
  domainPathToName,
  domainTag,
  normalizeDomainPath,
  splitDomainPath
} from './project-domains';

describe('doesProjectBelongToDomain', () => {
  const project = { root: 'libs/x', tags: ['domain:billing-checkout'] };

  it('matches a subdomain path to its hyphenated tag', () => {
    expect(doesProjectBelongToDomain(project, 'billing/checkout')).toBe(true);
  });

  it('returns false for another domain', () => {
    expect(doesProjectBelongToDomain(project, 'billing')).toBe(false);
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
