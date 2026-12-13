import { isValidHostname } from './is-valid-hostname';

describe('isValidHostname', () => {
  it('returns true for valid hostname', () => {
    expect(isValidHostname('example.com')).toBe(true);
  });

  it('returns true for valid hostname with subdomain', () => {
    expect(isValidHostname('sub.example.com')).toBe(true);
  });

  it('returns true for valid hostname with hyphen', () => {
    expect(isValidHostname('my-site.com')).toBe(true);
  });

  it('returns false for hostname starting with hyphen', () => {
    expect(isValidHostname('-example.com')).toBe(false);
  });

  it('returns false for hostname ending with hyphen', () => {
    expect(isValidHostname('example-.com')).toBe(false);
  });

  it('returns false for hostname with invalid characters', () => {
    expect(isValidHostname('exam!ple.com')).toBe(false);
  });

  it('returns false for overly long hostname', () => {
    const longHostname = 'a'.repeat(64) + '.com';
    expect(isValidHostname(longHostname)).toBe(false);
  });

  it('returns true for a dotted IPv4 address', () => {
    expect(isValidHostname('192.168.0.1')).toBe(true);
  });

  it('returns true for a single-label hostname', () => {
    expect(isValidHostname('localhost')).toBe(true);
  });

  it('returns true for a hostname with a trailing dot', () => {
    expect(isValidHostname('example.com.')).toBe(true);
  });

  it('returns true for a label of exactly 63 characters', () => {
    expect(isValidHostname(`${'a'.repeat(63)}.com`)).toBe(true);
  });

  it('returns true for a hostname of exactly 253 characters', () => {
    const label = 'a'.repeat(63);
    const hostname = [label, label, label, 'a'.repeat(61)].join('.');

    expect(hostname).toHaveLength(253);
    expect(isValidHostname(hostname)).toBe(true);
  });

  it('returns false for a hostname longer than 253 characters', () => {
    const label = 'a'.repeat(63);
    const hostname = [label, label, label, 'a'.repeat(62)].join('.');

    expect(hostname).toHaveLength(254);
    expect(isValidHostname(hostname)).toBe(false);
  });

  it('returns false for a bracketed IPv6 literal', () => {
    expect(isValidHostname('[::1]')).toBe(false);
  });

  it('returns false for a label with an underscore', () => {
    expect(isValidHostname('my_host.example.com')).toBe(false);
  });

  it('returns false for consecutive dots', () => {
    expect(isValidHostname('example..com')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isValidHostname('')).toBe(false);
  });
});
