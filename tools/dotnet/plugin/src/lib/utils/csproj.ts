import { runCommand } from '@cybertecpty/nx-utils';
import { joinPathFragments, type Tree, workspaceRoot } from '@nx/devkit';

/**
 * Adds a `ProjectReference` to `csprojPath` in `hostCsprojPath` with `dotnet add reference`,
 * which leaves an existing reference as it is. Both paths are workspace-relative.
 *
 * @throws when the .NET CLI is missing or exits non-zero.
 */
export async function addProjectReference(
  hostCsprojPath: string,
  csprojPath: string
): Promise<void> {
  const { success } = await runCommand({
    command: 'dotnet',
    args: ['add', hostCsprojPath, 'reference', csprojPath],
    cwd: workspaceRoot,
    notFoundHint: 'Install the .NET SDK pinned in global.json.'
  });

  if (!success) {
    throw new Error(
      `${csprojPath} could not be referenced from ${hostCsprojPath}. Add it with \`dotnet add ${hostCsprojPath} reference ${csprojPath}\`.`
    );
  }
}

/**
 * The workspace-relative path of the `.csproj` named for `assemblyName` in `projectRoot`. The file
 * need not exist.
 */
export function csprojPath(projectRoot: string, assemblyName: string): string {
  return joinPathFragments(projectRoot, `${assemblyName}.csproj`);
}

/**
 * The workspace-relative path of the `.csproj` directly inside `projectRoot`.
 *
 * @throws when there is none.
 */
export function findProjectCsproj(tree: Tree, projectRoot: string): string {
  const file = tree.children(projectRoot).find(child => child.endsWith('.csproj'));

  if (!file) {
    throw new Error(`No .csproj in ${projectRoot}.`);
  }

  return joinPathFragments(projectRoot, file);
}
