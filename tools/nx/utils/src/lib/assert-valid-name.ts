/** The same pattern as the `name` property in each generator's `schema.json`. */
export const NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * Throws when `name` is not kebab-case starting with a letter. A generator turns its `name` into
 * identifiers (`{Name}State`, `with{Name}`) as well as file names, and an identifier cannot start
 * with a digit. The Nx CLI checks this through `schema.json`; this covers a direct call to an
 * exported generator.
 */
export function assertValidName(name: string): void {
  if (!NAME_PATTERN.test(name)) {
    throw new Error(
      `Invalid name "${name}". Use kebab-case that starts with a letter, such as "book-search".`
    );
  }
}
