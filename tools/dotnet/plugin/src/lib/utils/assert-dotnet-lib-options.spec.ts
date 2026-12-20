import { assertDotnetLibOptions } from './assert-dotnet-lib-options';

describe('assertDotnetLibOptions', () => {
  it.each(['api', 'infra', 'services', 'utils'])('accepts the type %s', type => {
    expect(() => assertDotnetLibOptions({ domain: 'billing', type })).not.toThrow();
  });

  it.each(['app', 'ui', 'types', 'testing'])('rejects the type %s', type => {
    expect(() => assertDotnetLibOptions({ domain: 'billing', type })).toThrow(
      '`type` must be one of api, infra, services, utils'
    );
  });

  it('rejects a missing domain', () => {
    expect(() => assertDotnetLibOptions({ type: 'api' })).toThrow('`domain` must be provided');
  });

  it('accepts a subdomain path', () => {
    expect(() => assertDotnetLibOptions({ domain: 'billing/checkout', type: 'api' })).not.toThrow();
  });

  it.each(['Gaming Collection', '/billing', 'billing//checkout', 'billing/'])(
    'rejects the malformed domain "%s"',
    domain => {
      expect(() => assertDotnetLibOptions({ domain, type: 'api' })).toThrow();
    }
  );
});
