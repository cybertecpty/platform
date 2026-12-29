import type { NxProjectOptions } from '@cybertecpty/nx-types';
import { splitGroupPath } from './path-segments';
import { domainPathToName } from './project-domains';
import { NX_PROJECT_TYPES } from './project-types';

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

/**
 * Derives a project name from `domain`/`group`/`type` per ADR 0009's naming
 * formula (`<domain>[-<subdomain>...][-<group>]-<type>`), or returns `name`
 * verbatim when supplied as an override.
 *
 * `app` projects are a special case: their name consists exclusively of
 * `name`, so `domain`/`group` are ignored for naming purposes and `name` is
 * required.
 *
 * The literal `shared` domain is a second special case (ADR 0009 amendments,
 * 2026-09-19 and 2026-11-05): `shared` is always dropped from the *name* (only
 * the name — `projectDirFromOpts` still places it under `libs/shared/...`),
 * with or without a `group` (`fs-utils`, not `shared-fs-utils`; `utils`, not
 * `shared-utils`).
 */
export function projectNameFromOpts(opts: NxProjectOptions): string {
  const { domain, group, name: customName, type } = opts;

  if (type === 'app') {
    if (!customName) {
      throw new Error('`name` must be provided to derive a project name for app projects.');
    }

    return customName;
  }

  if (!domain && !group && !customName) {
    throw new Error(
      'At least one of `domain`, `group`, or `name` must be provided to derive a project name.'
    );
  }

  if (customName) {
    return customName;
  }

  let name = '';

  if (domain && domain !== 'shared') {
    name = domainPathToName(domain);
  }

  if (group) {
    const groupName = splitGroupPath(group).join('-');
    name = name ? `${name}-${groupName}` : groupName;
  }

  return name ? `${name}-${type}` : type;
}

/**
 * Removes the project type suffix from the provided project name.
 */
export function stripProjectTypeFromName(projectName: string): string {
  const suffixPattern = new RegExp(`-(${NX_PROJECT_TYPES.join('|')})$`, 'g');

  return projectName.replace(suffixPattern, '');
}
