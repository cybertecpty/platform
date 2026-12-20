import { runCommand } from '@cybertecpty/nx-utils';
import { joinPathFragments, workspaceRoot } from '@nx/devkit';

/** The root solution file every .NET project is listed in (ADR 0017). */
export const SOLUTION_FILE = 'Platform.slnx';

/**
 * Lists a .NET project in the root solution with `dotnet sln add`, in a solution folder that
 * mirrors the project's directory.
 *
 * @throws when the .NET CLI is missing or exits non-zero.
 */
export async function addToSolution(root: string, assemblyName: string): Promise<void> {
  const { success } = await runCommand({
    command: 'dotnet',
    args: [
      'sln',
      SOLUTION_FILE,
      'add',
      joinPathFragments(root, `${assemblyName}.csproj`),
      '--solution-folder',
      root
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
