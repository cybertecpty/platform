import type { ProjectConfiguration, Tree } from '@nx/devkit';
import { findProjectCsproj } from './csproj';

/**
 * Returns the name of the project Open API json file
 */
export function projectOpenApiDocument(
  tree: Tree,
  project: ProjectConfiguration,
  domain: string | undefined
): string {
  const csproj = findProjectCsproj(tree, project.root);

  let fileName = csproj.slice(project.root.length + 1, -'.csproj'.length);

  if (domain) {
    fileName += `_${domain}`;
  }

  return `${fileName}.json`;
}
