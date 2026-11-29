import { addProjectConfiguration, readJson, writeJson, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { configureAngularVitestProject } from './vitest-config';

/**
 * Two levels under the workspace root, so the generated `../../vitest.base.mts` import resolves.
 * `dist` is gitignored, and unlike `tmp` it is a place Analog compiles components from.
 */
const ROOT = 'dist/ng-lib-render-spec';
const WORKSPACE_ROOT = resolve(import.meta.dirname, '../../../../../..');
const LIB_DIR = join(WORKSPACE_ROOT, ROOT);

const COMPONENT = `import { Component } from '@angular/core';

@Component({ selector: 'ct-hello', templateUrl: './hello.html' })
export class Hello {}
`;

const COMPONENT_SPEC = `import { TestBed } from '@angular/core/testing';
import { Hello } from './hello';

describe('Hello', () => {
  it('renders its template', () => {
    const fixture = TestBed.createComponent(Hello);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('hello');
  });
});
`;

const TEST_SETUP = `import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import '@angular/compiler';

setupTestBed();
`;

/** The `tsconfig.spec.json` `@nx/angular:library` writes, as `ng-lib` receives it. */
const UPSTREAM_SPEC_TSCONFIG = {
  extends: './tsconfig.json',
  compilerOptions: {
    outDir: '../../dist/out-tsc',
    types: ['vitest/globals', 'vitest/importMeta', 'vite/client', 'node', 'vitest']
  },
  include: ['vite.config.mts', 'vitest.config.mts', 'src/**/*.spec.ts'],
  files: ['src/test-setup.ts']
};

function runVitest() {
  return spawnSync(
    process.execPath,
    [
      join(WORKSPACE_ROOT, 'node_modules/vitest/vitest.mjs'),
      'run',
      '--root',
      LIB_DIR,
      '--config',
      join(LIB_DIR, 'vitest.config.mts')
    ],
    { cwd: LIB_DIR, encoding: 'utf-8', env: { ...process.env, CI: '' } }
  );
}

function writeLib(files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    const file = join(WORKSPACE_ROOT, path);

    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

/**
 * Generates the Vitest setup of an Angular library with the real `configureAngularVitestProject`,
 * writes it to disk with a component whose template is a separate file, and runs its spec. Analog
 * compiles components by emitting them from the spec tsconfig's program, so a `noEmit` there leaves
 * the component uncompiled and the spec fails.
 */
describe('vitest-config: a component spec in a generated Angular library', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    addProjectConfiguration(tree, 'render-spec', { root: ROOT, projectType: 'library' });
    tree.write(`${ROOT}/vite.config.mts`, 'export default {};');
    writeJson(tree, `${ROOT}/tsconfig.spec.json`, UPSTREAM_SPEC_TSCONFIG);
  });

  afterEach(() => {
    rmSync(LIB_DIR, { recursive: true, force: true });
  });

  function writeGeneratedLib(): void {
    writeLib({
      [`${ROOT}/vitest.config.mts`]: tree.read(`${ROOT}/vitest.config.mts`, 'utf-8') ?? '',
      [`${ROOT}/tsconfig.spec.json`]: JSON.stringify(readJson(tree, `${ROOT}/tsconfig.spec.json`)),
      [`${ROOT}/tsconfig.json`]: JSON.stringify({
        extends: '../../tsconfig.base.json',
        compilerOptions: { module: 'preserve' },
        files: [],
        include: [],
        references: [{ path: './tsconfig.spec.json' }]
      }),
      [`${ROOT}/src/test-setup.ts`]: TEST_SETUP,
      [`${ROOT}/src/lib/hello.ts`]: COMPONENT,
      [`${ROOT}/src/lib/hello.html`]: '<p>hello</p>',
      [`${ROOT}/src/lib/hello.spec.ts`]: COMPONENT_SPEC
    });
  }

  it('renders a component with a `templateUrl`', () => {
    configureAngularVitestProject(tree, 'render-spec');
    writeGeneratedLib();

    const { status, stdout, stderr } = runVitest();

    expect(`${stdout}${stderr}`).toContain('1 passed');
    expect(status).toBe(0);
  }, 120_000);

  it('fails to compile the component when `tsconfig.spec.json` sets `noEmit`', () => {
    configureAngularVitestProject(tree, 'render-spec');
    writeGeneratedLib();
    writeLib({
      [`${ROOT}/tsconfig.spec.json`]: JSON.stringify({
        ...readJson(tree, `${ROOT}/tsconfig.spec.json`),
        compilerOptions: {
          ...readJson(tree, `${ROOT}/tsconfig.spec.json`).compilerOptions,
          noEmit: true
        }
      })
    });

    const { status, stdout, stderr } = runVitest();

    expect(`${stdout}${stderr}`).toContain('is not in the TypeScript program');
    expect(status).not.toBe(0);
  }, 120_000);
});
