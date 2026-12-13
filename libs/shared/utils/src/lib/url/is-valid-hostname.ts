/**
 * Checks if a given hostname is valid according to standard hostname rules:
 * at most 253 characters in total, dot-separated labels of 1-63 letters,
 * digits or hyphens that neither start nor end with a hyphen, and an optional
 * trailing dot. Dotted IPv4 addresses pass, because their labels are digits.
 *
 * Bracketed IPv6 literals (`[::1]`) and labels with underscores are rejected.
 *
 * @param hostname - The hostname string to validate.
 * @returns True if the hostname is valid, false otherwise.
 */
export function isValidHostname(hostname: string): boolean {
  const hostnameRegex =
    /^(?=.{1,253}$)(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.(?!-)[A-Za-z0-9-]{1,63}(?<!-))*\.?$/;
  return hostnameRegex.test(hostname);
}
