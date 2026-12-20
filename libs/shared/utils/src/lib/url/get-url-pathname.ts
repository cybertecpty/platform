/**
 * Gets the pathname of a URL, without its query string or fragment.
 *
 * A relative URL (`/users/1?x=2`) is resolved against a placeholder origin, so only its pathname
 * is meaningful.
 *
 * @param url - An absolute or relative URL.
 * @returns The pathname, or `undefined` when the URL is empty, `null`, `undefined` or cannot be parsed.
 */
export function getUrlPathname(url: string | null | undefined): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    return new URL(url, 'http://localhost').pathname;
  } catch {
    return undefined;
  }
}
