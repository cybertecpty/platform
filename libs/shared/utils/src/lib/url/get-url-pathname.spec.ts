import { getUrlPathname } from './get-url-pathname';

describe('getUrlPathname', () => {
  it.each([
    ['an absolute URL', 'https://api.example.com/api/users/1', '/api/users/1'],
    ['a relative URL', '/users/1', '/users/1'],
    ['a URL with a query string and a fragment', 'https://example.com/users?page=2#top', '/users'],
    ['a relative URL with a query string', '/users?page=2', '/users'],
    ['an origin with no path', 'https://example.com', '/']
  ])('returns the pathname of %s', (_name, url, expected) => {
    expect(getUrlPathname(url)).toBe(expected);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['an unparsable URL', 'http://']
  ])('returns undefined for %s', (_name, url) => {
    expect(getUrlPathname(url)).toBeUndefined();
  });
});
