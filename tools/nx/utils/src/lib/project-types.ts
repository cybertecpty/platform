import type { NxProjectType } from '@cybertecpty/nx-types';
import type { ProjectConfiguration } from '@nx/devkit';
import { createProjectTag, hasProjectTag, projectTagValues } from './project-tags';

/**
 * Maps every `NxProjectType` member to `true`. Its only purpose is to be the
 * source `NX_PROJECT_TYPES` is derived from — TypeScript requires this object
 * literal to have exactly the members of `NxProjectType`, so adding, removing,
 * or renaming a type without updating this map is a compile error instead of
 * a silent runtime gap.
 */
const NX_PROJECT_TYPE_MAP: Record<NxProjectType, true> = {
  api: true,
  app: true,
  core: true,
  'data-access': true,
  feature: true,
  infra: true,
  plugin: true,
  services: true,
  testing: true,
  types: true,
  ui: true,
  utils: true
};

/**
 * Array of recognized Nx project types, derived from `NX_PROJECT_TYPE_MAP` so
 * it can never drift from the `NxProjectType` union it mirrors.
 */
export const NX_PROJECT_TYPES: readonly NxProjectType[] = Object.keys(
  NX_PROJECT_TYPE_MAP
) as NxProjectType[];

/**
 * Throws if project type is not a recognized Nx project type. The optional `validTypes`
 * array can be used to restrict the allowed types to a subset of `NxProjectType`.
 * The default is all recognized types.
 *
 * @throws when project type is not a recognized Nx project type, or not in `validTypes`.
 */
export function assertProjectIsOfType(
  typeOrConfig: NxProjectType | ProjectConfiguration,
  validTypes = NX_PROJECT_TYPES
): void {
  const type = normalizeProjectType(typeOrConfig);

  if (type && validTypes.includes(type)) {
    return;
  }

  const expected = validTypes.join(', ');

  if (typeof typeOrConfig === 'string') {
    throw new Error(`\`type\` must be one of ${expected}; received "${type}".`);
  }

  const actual = type ? `type "${type}"` : 'no type tag';

  throw new Error(`Project "${typeOrConfig.name}" must be of type ${expected}, but has ${actual}.`);
}

/**
 * Returns the first `type` tag of a project, or `undefined` if none. A project with no tags is of no type.
 */
export function getProjectType(
  projectConfig: Pick<ProjectConfiguration, 'tags'>
): NxProjectType | undefined {
  return projectTagValues(projectConfig.tags ?? [], 'type')[0] as NxProjectType | undefined;
}

/**
 * Whether `project` carries a `type:{type}` tag matching any of the provided project `types`.
 */
export function isProjectOfAnyType(
  project: Pick<ProjectConfiguration, 'tags'>,
  types: readonly NxProjectType[]
): boolean {
  return types.some(type => isProjectOfType(project, type));
}

/**
 * Whether `project` carries the `type:{type}` tag. A project with no tags is of no type.
 */
export function isProjectOfType(
  project: Pick<ProjectConfiguration, 'tags'>,
  type: NxProjectType
): boolean {
  return hasProjectTag(project.tags ?? [], createProjectTag('type', type));
}

/**
 * Removes the project type suffix from the provided project name.
 */
export function stripProjectTypeFromName(projectName: string): string {
  const suffixPattern = new RegExp(`-(${NX_PROJECT_TYPES.join('|')})$`, 'g');

  return projectName.replace(suffixPattern, '');
}

/**
 * Performs project type normalization by either returning the provided type
 * or attempting to obtain the type from the project config.  Returns
 * undefined if the project has no type.
 */
function normalizeProjectType(
  typeOrConfig: NxProjectType | ProjectConfiguration
): NxProjectType | undefined {
  return typeof typeOrConfig === 'string' ? typeOrConfig : getProjectType(typeOrConfig);
}
