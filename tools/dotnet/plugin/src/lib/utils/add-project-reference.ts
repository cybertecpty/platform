import { runCommand } from '@cybertecpty/nx-utils';
import { workspaceRoot } from '@nx/devkit';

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
