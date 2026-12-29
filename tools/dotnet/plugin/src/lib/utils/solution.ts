import { runCommand } from '@cybertecpty/nx-utils';
import { workspaceRoot } from '@nx/devkit';
import { csprojPath } from './csproj';

/** The root solution file every .NET project is listed in (ADR 0017). */
export const SOLUTION_FILE = 'Platform.slnx';

/**
 * Lists a .NET project in the root solution with `dotnet sln add`, in a solution folder that
 * mirrors the project's directory.
 *
 * @param projectRoot path to the project root, relative to the workspace root (e.g. `libs/backend/foo/bar`)
 * @param assemblyName the name of the project's main assembly
 *
 * @throws when the .NET CLI is missing or exits non-zero.
 */
export async function addToSolution(projectRoot: string, assemblyName: string): Promise<void> {
  const { success } = await runCommand({
    command: 'dotnet',
    args: [
      'sln',
      SOLUTION_FILE,
      'add',
      csprojPath(projectRoot, assemblyName),
      '--solution-folder',
      projectRoot
    ],
    cwd: workspaceRoot,
    notFoundHint: 'Install the .NET SDK pinned in global.json.'
  });

  if (!success) {
    throw new Error(
      `The project was created but could not be added to ${SOLUTION_FILE}. Add it with \`dotnet sln ${SOLUTION_FILE} add\`.`
    );
  }
}
