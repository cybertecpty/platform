import type { SetRequired } from 'type-fest';
import type { NxProjectLibType } from './nx-project-lib-type';

/**
 * The fully-resolved project options the generators consume: `name`,
 * `directory`, and `tags` are always present.
 */
export type NormalizedNxProjectOptions<
  S extends NxProjectPlatform = NxProjectPlatform,
  T extends NxProjectType = NxProjectType
> = SetRequired<NxProjectOptions<S, T>, 'name' | 'tags'> & {
  directory: string;
};

/**
 * Common options for all Nx project generators.
 */
export interface NxProjectOptions<
  S extends NxProjectPlatform = NxProjectPlatform,
  T extends NxProjectType = NxProjectType
> {
  /**
   * The folder of the app (ADR 0023), `apps/<app>`, not a project name. The project is tagged
   * `app:<app>`. A lib is also placed under `apps/<app>` instead of `libs` —
   * `apps/<app>/<domain>[/<subdomain>...]/[<group>/]<type>`; an app project's directory does not
   * change, and it takes no `domain`. Must be a single path segment. Not for
   * `platform:tools` projects, nor a lib of the `shared` domain.
   */
  app?: string;
  /**
   * The product domain and optional subdomains this project belongs to.
   * Subdomains are separated by a forward slash (e.g. `atlas/identity`). Each
   * segment must be lowercase alphanumeric words joined by single hyphens
   * (e.g. `game-collector`) — no leading, trailing, or doubled slashes.
   * Omit for tools projects.
   */
  domain?: string;
  /**
   * An optional label distinguishing this project from siblings of the same
   * type within its domain. Added to the project name and directory between
   * the domain and the type (e.g. `<domain>/<group>/<type>`). May nest with
   * `/` (`angular/logging`); each segment is lowercase alphanumeric words
   * joined by single hyphens, with no leading, trailing, or doubled slashes.
   * The segments become directories and, joined with hyphens, part of the name.
   *
   * Cosmetic only — unlike a subdomain, it carries no tag and isn't enforced
   * by module boundaries. Omittable for domain-singleton types (`infra`,
   * `core`); expected from the first lib for types that are
   * typically many-per-domain (`feature`, `ui`, `data-access`, `api`,
   * `services`, `utils`, `testing`) to avoid a rename once a second one
   * shows up.
   *
   * No effect for `app` projects — apps live in a flat `apps/<name>`
   * directory (ADR 0010) with no group segment to occupy.
   */
  group?: string;
  /**
   * Overrides the derived project name outright, bypassing the
   * domain/group/type naming formula for naming purposes only.
   *
   * Does not change where the project lives — its directory is still
   * derived from `domain`/`group`/`type` exactly as it would be without
   * `name`. Use it to register a project under an arbitrary name (e.g.
   * preserving an existing project's name while relocating it into this
   * convention).
   *
   * Required for `app` projects — an app's name consists exclusively of
   * this value; `domain`/`group` are never used to derive it.
   */
  name?: string;
  /**
   * Additional freeform tags to append to the generated `platform:`/`type:`/
   * `domain:` tags, comma-separated as accepted by the underlying
   * `@nx/*:library` generator's `--tags` flag.
   */
  tags?: string;
  /**
   * The project's `platform:` tag (ADR 0004's three-axis tag system) — one of
   * `backend`, `frontend`, `shared`, or `tools`. Implied by `type` for most
   * values; must be set explicitly for the three platform-polymorphic types
   * (`utils`, `testing`, `types`), since the type alone doesn't determine it.
   */
  platform: S;
  /**
   * The project's `type:` tag (ADR 0004) and the final segment of its
   * directory path (ADR 0009): `libs/<domain>[/<subdomain>...]/[<group>/]<type>`
   * or `tools/[<group>/]<type>`.
   */
  type: T;
}

/**
 * Union of all valid Nx project platforms.
 */
export type NxProjectPlatform = 'backend' | 'frontend' | 'shared' | 'tools';

/**
 * Union of all valid Nx project types.
 */
export type NxProjectType = 'app' | NxProjectLibType;
