import { parseJson } from '@nx/devkit';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The tags of every project under `apps/`, `libs/` and `tools/`, from its `project.json` or the
 * `nx` field of its `package.json`. A tag is listed once per project that has it.
 *
 * `eslint.config.mjs` builds the `domain:` rows from them. It reads the files itself because the
 * project graph may not exist yet when ESLint loads its config. It imports only installed packages
 * and Node, and keeps the `.mts` extension, so that bare Node can load it. `parseJson` accepts the
 * comments Nx allows in these files.
 *
 * @param workspaceRoot - The workspace root.
 */
export function listProjectTags(workspaceRoot: string): string[] {
  const files = globSync('{apps,libs,tools}/**/{project,package}.json', {
    cwd: workspaceRoot,
    exclude: path => path.endsWith('node_modules')
  });

  return files.flatMap(file => {
    const { tags = [], nx } = parseJson<{
      tags?: string[];
      nx?: { tags?: string[] };
    }>(readFileSync(join(workspaceRoot, file), 'utf-8'));

    return [...tags, ...(nx?.tags ?? [])];
  });
}
