import { listFilesRecursively } from '@cybertecpty/nx-utils';
import type { Tree } from '@nx/devkit';
import { readProjectConfiguration } from '@nx/devkit';
import { findProjectCsproj } from './csproj';

/** The package that writes a host's OpenAPI documents at build time. */
const DOCUMENT_PACKAGE = 'Microsoft.Extensions.ApiDescription.Server';

export interface HostProgramStepsOptions {
  /** The host app project. */
  host: string;
  /** The api libs whose endpoints the host is to map. */
  apiLibs: string[];
  /** Set for a document the host does not register yet. */
  registerDocument: boolean;
}

/**
 * The steps left to the developer in the host app: registering the OpenAPI document, mapping each
 * api lib's endpoints and, if the host lacks it, adding the package that writes the document.
 */
export function hostProgramSteps(
  tree: Tree,
  { host, apiLibs, registerDocument }: HostProgramStepsOptions
): string {
  const { root } = readProjectConfiguration(tree, host);
  const endpoints = apiLibs.map(name => ({ name, ...readEndpointsClass(tree, name) }));
  const steps: string[] = [];

  for (const { namespace } of endpoints) {
    if (namespace) {
      steps.push(`using ${namespace};`);
    }
  }

  if (registerDocument) {
    const { className = '<Endpoints>' } = endpoints.find(lib => lib.className) ?? {};
    steps.push(`builder.Services.AddOpenApi(${className}.DocumentName);`);
  }

  for (const { name, mapMethod } of endpoints) {
    steps.push(mapMethod ? `app.${mapMethod}();` : `// map ${name}'s endpoints`);
  }

  const lines = [
    `In ${root}/Program.cs (map on the route group of its other endpoints, if any):`,
    ...steps.map(step => `  ${step}`)
  ];

  if (!tree.read(findProjectCsproj(tree, root), 'utf-8')?.includes(DOCUMENT_PACKAGE)) {
    lines.push(`Add the ${DOCUMENT_PACKAGE} package to ${findProjectCsproj(tree, root)}.`);
  }

  return lines.join('\n');
}

/** The namespace, class and map method of the endpoints an api lib declares, where found. */
function readEndpointsClass(
  tree: Tree,
  project: string
): { namespace?: string; className?: string; mapMethod?: string } {
  const { root } = readProjectConfiguration(tree, project);

  for (const path of listFilesRecursively(tree, root)) {
    const source = path.endsWith('.cs') ? (tree.read(path, 'utf-8') ?? '') : '';
    const mapMethod = /\s(\w+)\(\s*this IEndpointRouteBuilder\b/.exec(source)?.[1];

    if (mapMethod && source.includes('const string DocumentName')) {
      return {
        mapMethod,
        namespace: /^namespace ([\w.]+)/m.exec(source)?.[1],
        // Modifiers only before `class`, so a comment that mentions one does not match.
        className: /^[\w \t]*\bclass (\w+)/m.exec(source)?.[1]
      };
    }
  }

  return {};
}
