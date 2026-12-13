import { isValidHttpUrl } from './is-valid-http-url';

describe('isValidHttpUrl', () => {
  it('returns true for valid HTTP URL', () => {
    expect(isValidHttpUrl('http://example.com')).toBe(true);
  });

  it('returns true for valid HTTPS URL', () => {
    expect(isValidHttpUrl('https://example.com')).toBe(true);
  });

  it('returns false for invalid URL scheme', () => {
    expect(isValidHttpUrl('ftp://example.com')).toBe(false);
  });

  it('returns false for malformed URL', () => {
    expect(isValidHttpUrl('htp:/example.com')).toBe(false);
  });

  it('returns true for a URL with a port, path, query and fragment', () => {
    expect(isValidHttpUrl('https://example.com:8080/a/b?c=d#e')).toBe(true);
  });

  it('returns true for an IPv4 URL', () => {
    expect(isValidHttpUrl('http://127.0.0.1:3000')).toBe(true);
  });

  it('returns false for a URL whose hostname is invalid', () => {
    expect(isValidHttpUrl('http://my_host.example.com')).toBe(false);
  });

  it('returns false for an IPv6 URL', () => {
    expect(isValidHttpUrl('http://[::1]:3000')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isValidHttpUrl('')).toBe(false);
  });

  it('returns false for non-URL strings', () => {
    expect(isValidHttpUrl('just a string')).toBe(false);
  });
});
