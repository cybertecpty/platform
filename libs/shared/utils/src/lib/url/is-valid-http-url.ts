import { isValidHostname } from './is-valid-hostname';

/**
 * Checks if a given string is a valid HTTP or HTTPS URL.
 *
 * @param url - The URL string to validate.
 * @returns True if the URL is valid and uses HTTP or HTTPS scheme, false otherwise.
 */
export function isValidHttpUrl(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    return ['http:', 'https:'].includes(parsedUrl.protocol) && isValidHostname(parsedUrl.hostname);
  } catch {
    return false;
  }
}
