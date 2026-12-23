import type { CreateNodesResult, TargetConfiguration } from '@nx/devkit';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

interface DotnetProject {
  name: string;
  projectFile: string;
  tags: string[];
}

/**
 * The file that opts a lib into generated types. Its presence is all that is read.
 */
export const TYPESGEN_CONFIG_FILE = 'typesgen.json';

/**
 * The name of the inferred target. The workspace's `targetDefaults` depend on it by this name.
 */
export const TYPESGEN_TARGET_NAME = 'typesgen';

const DOMAIN_TAG_PREFIX = 'domain:';

/**
 * The inferred `typesgen` target and backend dependencies of the lib holding a `typesgen.json`.
 *
 * The lib's `domain:` tag names the OpenAPI document. The host app is the `type:app` .NET project
 * that references a `type:api` library of that domain, and the lib depends on the app's references in
 * that domain or the shared one. It does not depend on the app, which a `type:testing` project may
 * not reach (ADR 0017). Without exactly one host app the target fails, and says so.
 */
export function createNodesForTypesgenConfig(
  configFile: string,
  projectFiles: readonly string[],
  workspaceRoot: string
): CreateNodesResult {
  const root = posix.dirname(configFile);
  const domainTag = readProjectJson(workspaceRoot, root).tags?.find(tag =>
    tag.startsWith(DOMAIN_TAG_PREFIX)
  );
  if (!domainTag) {
    throw new Error(`${configFile}: the project needs a domain: tag in its project.json`);
  }
  const domain = domainTag.slice(DOMAIN_TAG_PREFIX.length);

  const projects = new Map(
    projectFiles.map(projectFile => {
      const { name, tags } = readProjectJson(workspaceRoot, posix.dirname(projectFile));
      return [projectFile, { name: name ?? '', projectFile, tags: tags ?? [] }];
    })
  );
  const hosts = [...projects.values()]
    .filter(project => project.tags.includes('type:app'))
    .map(app => ({
      app,
      references: readProjectReferences(workspaceRoot, app.projectFile).flatMap(
        projectFile => projects.get(projectFile) ?? []
      )
    }))
    .filter(({ references }) =>
      references.some(({ tags }) => tags.includes(domainTag) && tags.includes('type:api'))
    );

  if (hosts.length !== 1) {
    const found = hosts.map(({ app }) => app.name).join(' ') || 'none';
    return {
      projects: {
        [root]: { targets: { [TYPESGEN_TARGET_NAME]: createMissingHostTarget(domain, found) } }
      }
    };
  }

  const [{ app, references }] = hosts;
  return {
    projects: {
      [root]: {
        implicitDependencies: references
          .filter(({ tags }) => tags.includes(domainTag) || tags.includes('domain:shared'))
          .map(({ name }) => name),
        targets: { [TYPESGEN_TARGET_NAME]: createTypesgenTarget(app, domain) }
      }
    }
  };
}

function createMissingHostTarget(domain: string, found: string): TargetConfiguration {
  return {
    executor: 'nx:run-commands',
    cache: false,
    // Whatever changes which apps host the domain must mark the lib affected, or a PR passes
    // without running this target.
    inputs: ['{workspaceRoot}/**/*.{csproj,fsproj,vbproj}', '{workspaceRoot}/**/project.json'],
    options: {
      command: `echo typesgen needs one app that references a ${domain} API library, found ${found} && exit 1`
    }
  };
}

function createTypesgenTarget(app: DotnetProject, domain: string): TargetConfiguration {
  const appRoot = posix.dirname(app.projectFile);
  const projectExtension = posix.extname(app.projectFile);
  const sourceExtension = projectExtension.replace(/proj$/, '');
  const assembly = posix.basename(app.projectFile, projectExtension);
  const document = `${assembly}_${domain}.json`;

  return {
    executor: 'nx:run-commands',
    cache: true,
    dependsOn: [`${app.name}:build`],
    inputs: [
      { dependentTasksOutputFiles: `**/${document}` },
      '{workspaceRoot}/redocly.yaml',
      { externalDependencies: ['openapi-typescript'] },
      `{workspaceRoot}/${appRoot}/**/*${sourceExtension}`,
      `{workspaceRoot}/${appRoot}/*${projectExtension}`,
      '{workspaceRoot}/package.json'
    ],
    outputs: ['{projectRoot}/src/lib/generated'],
    options: {
      command: `openapi-typescript ${appRoot}/obj/${document} --output {projectRoot}/src/lib/generated/${domain}.ts --redocly redocly.yaml`
    },
    metadata: {
      description: `Generates the lib's types from the ${domain} OpenAPI document of ${app.name}.`
    }
  };
}

function readProjectJson(workspaceRoot: string, root: string): { name?: string; tags?: string[] } {
  const path = join(workspaceRoot, root, 'project.json');
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf-8')) as { name?: string; tags?: string[] })
    : {};
}

/**
 * The project files a .NET project file references, as workspace-relative paths.
 */
function readProjectReferences(workspaceRoot: string, projectFile: string): string[] {
  const xml = readFileSync(join(workspaceRoot, projectFile), 'utf-8').replace(
    /<!--[\s\S]*?-->/g,
    ''
  );

  // Quoted attribute values are skipped whole, since a `Condition` may hold `>`.
  const references = xml.matchAll(
    /<ProjectReference\b(?:[^>"']|"[^"]*"|'[^']*')*?\sInclude\s*=\s*(["'])(.+?)\1/g
  );

  return Array.from(references, ([, , include]) => include.split(';'))
    .flat()
    .map(path => posix.join(posix.dirname(projectFile), path.trim().replaceAll('\\', '/')));
}
