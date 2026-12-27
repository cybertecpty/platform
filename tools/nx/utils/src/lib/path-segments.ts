/**
 * A single well-formed path segment: lowercase alphanumeric words joined by single
 * hyphens. The `pattern` of every `schema.json` option that mirrors
 * `assertValidPathSegment` must stay equivalent to this.
 */
export const PATH_SEGMENT_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Throws unless `value` is a single well-formed path segment: lowercase
 * alphanumeric words joined by single hyphens. Rejects empty strings,
 * leading/trailing/doubled hyphens, slashes, and uppercase — the class of
 * malformed input a leading/trailing/doubled `/` in `domain` or `group`, or a
 * multi-segment generator `directory` would otherwise pass through silently.
 */
export function assertValidPathSegment(
  value: string,
  optionName: 'app' | 'directory' | 'domain' | 'group'
): void {
  if (!PATH_SEGMENT_PATTERN.test(value)) {
    throw new Error(
      `\`${optionName}\` segment "${value}" must be lowercase alphanumeric words joined by single hyphens.`
    );
  }
}

/**
 * Splits a group path into its `/`-separated segments, validating each one.
 * A group may nest (`angular/logging`); the segments become directories and,
 * joined with hyphens, part of the project name (ADR 0009).
 */
export function splitGroupPath(path: string): string[] {
  return splitValidatedPath(path, 'group');
}

/**
 * Splits a `/`-separated path into its segments, validating each one.
 *
 * @throws when a segment is not well-formed; the message names `optionName`.
 */
export function splitValidatedPath(path: string, optionName: 'domain' | 'group'): string[] {
  const segments = path.split('/');

  for (const segment of segments) {
    assertValidPathSegment(segment, optionName);
  }

  return segments;
}
