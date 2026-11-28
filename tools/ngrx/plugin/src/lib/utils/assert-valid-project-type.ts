import type { NxProjectLibType } from '@cybertecpty/nx-types';
import { isProjectOfType } from '@cybertecpty/nx-utils';
import type { ProjectConfiguration } from '@nx/devkit';

const INVALID_SIGNAL_STORE_PROJECT_TYPES: NxProjectLibType[] = ['testing', 'types'];

export function assertValidProjectType(projectConfig: ProjectConfiguration): void {
  const invalidType = INVALID_SIGNAL_STORE_PROJECT_TYPES.find(type =>
    isProjectOfType(projectConfig, type)
  );

  if (invalidType) {
    throw new Error(
      `Invalid project type for Signal Store or Signal Store Feature: "${
        invalidType
      }". Project type cannot be any of: ${INVALID_SIGNAL_STORE_PROJECT_TYPES.join(', ')}`
    );
  }
}
