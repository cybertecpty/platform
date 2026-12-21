import { definePreviewConfig } from '@cybertecpty/playwright-testing';
import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

// Smoke e2e for the gamers-source app (apps/gamers-source/core), as its own type:e2e project
// (ADR 0010). Deliberately self-contained (no @nx/devkit imports): the Nx native module cannot
// load inside Playwright's ESM config loader. The webServer serves the production build of the
// app through its `serve-static` target, so the tests exercise the shipped output.
//
// `definePreviewConfig` owns the port (per checkout, project and target, pinned by
// `<TARGET>_PORT`),
// `reuseExistingServer: false` and `BASE_URL`, which points the run at a deployed site and
// skips the local webServer.
export function createConfig(target = 'e2e') {
  const { baseURL, webServer } = definePreviewConfig({
    project: 'gamers-source-core',
    target,
    workspaceRoot: resolve(import.meta.dirname, '../../..'),
    previewCommand: port => `pnpm exec nx run gamers-source-core:serve-static --port=${port}`
  });
  const isCI = !!process.env['CI'];

  return defineConfig({
    testDir: './src',
    fullyParallel: true,
    forbidOnly: isCI,
    retries: isCI ? 1 : 0,
    reporter: 'list',
    use: {
      baseURL,
      trace: 'on-first-retry'
    },
    webServer,
    // Chromium only: it is the one browser CI installs.
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
  });
}

export default createConfig();
