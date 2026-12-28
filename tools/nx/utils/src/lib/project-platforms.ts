import type { NxProjectPlatform } from '@cybertecpty/nx-types';
import type { ProjectConfiguration } from '@nx/devkit';
import { hasProjectTag, projectTag, projectTagValues } from './project-tags';

/**
 * Maps every `NxProjectPlatform` member to `true`. Its only purpose is to be the
 * source `NX_PROJECT_PLATFORMS` is derived from — TypeScript requires this object
 * literal to have exactly the members of `NxProjectPlatform`, so adding, removing,
 * or renaming a platform without updating this map is a compile error instead of
 * a silent runtime gap.
 */
const NX_PROJECT_PLATFORM_MAP: Record<NxProjectPlatform, true> = {
  backend: true,
  frontend: true,
  shared: true,
  tools: true
};

/**
 * Array of recognized Nx project platforms, derived from `NX_PROJECT_PLATFORM_MAP` so
 * it can never drift from the `NxProjectPlatform` union it mirrors.
 */
export const NX_PROJECT_PLATFORMS: readonly NxProjectPlatform[] = Object.keys(
  NX_PROJECT_PLATFORM_MAP
) as NxProjectPlatform[];

export const PLATFORM_TAG_KEY = 'platform';

export function assertProjectIsOfPlatform(
  project: ProjectConfiguration,
  platform: NxProjectPlatform
): void {
  if (!hasPlatformTag(project, platform)) {
    const projectPlatform = getProjectPlatforms(project)[0];

    throw new Error(
      `Expected project "${project.name}" to be tagged with platform "${platform}", but instead is tagged with platform "${projectPlatform}"`
    );
  }
}

/**
 * The values of a project's `platform:` tags, or an empty list when it has none. The values are
 * not checked against `NX_PROJECT_PLATFORMS`.
 */
export function getProjectPlatforms(project: ProjectConfiguration): NxProjectPlatform[] {
  return projectTagValues(project, PLATFORM_TAG_KEY) as NxProjectPlatform[];
}

export function hasPlatformTag(
  project: ProjectConfiguration,
  platform: NxProjectPlatform
): boolean {
  return hasProjectTag(project, platformTag(platform));
}

export function isBackendProject(project: ProjectConfiguration): boolean {
  return hasPlatformTag(project, 'backend');
}

export function platformTag(platform: NxProjectPlatform): string {
  return projectTag(PLATFORM_TAG_KEY, platform);
}
