# 12. Astro for static content sites

- Status: accepted
- Date: 2026-09-23
- Deciders: djmcgrath
- Implemented by (planned): the `apps/cybertec-io` migration; the ADR 0005 and ADR 0007
  amendments in this change

## Context and problem statement

ADR 0005 locked the application stack to Angular (frontend) and NestJS (backend), and
states that "adding a third application stack … requires a new ADR". This is that ADR.

The `cybertec.io` public site already exists as an Astro app from an archived version of
this repo. That version has no git history left, and it never used an Nx Astro plugin, so
there is nothing to preserve beyond the source files themselves. The question is whether
to bring the site in as Astro or rewrite it in Angular to stay inside ADR 0005.

A marketing or content site has a different profile from the product apps ADR 0005 was
written for: mostly static pages, little client state, and SEO and first-load performance
count for more than rich interactivity. Angular can serve it (SSR or prerendering), but that
means shipping a SPA framework to render mostly static HTML.

## Decision drivers

- The site already works in Astro. A rewrite costs effort and adds nothing for users.
- Content sites should ship close to zero JavaScript by default.
- Keep ADR 0005's intent: one frontend framework for product apps. The exception should be
  narrow enough that it doesn't become "pick any framework".
- Stay inside the workspace's existing guardrails: pnpm (ADR 0001), module-boundary tags
  (ADR 0004), typed linting (ADR 0006), the coverage gate (ADR 0007).

## Considered options

1. **Import the Astro app as-is, scoped to static content sites.**
2. **Rewrite the site in Angular** (SSG or prerendering via `@angular/ssr`).
3. **Keep the site outside the monorepo.**

## Decision outcome

Chosen option: **1 — Astro, scoped to static or mostly static content sites.**

- Option 2 keeps the stack uniform but spends a rewrite on a site that already works, and
  gets a heavier result for this kind of page.
- Option 3 loses shared tooling, shared libs (`type:types`, `type:utils`, `type:ui`
  tokens) and the CI and coverage gates, and it undoes "platform is the only product repo".

### Locked parameters

- **Scope: content sites only.** Marketing, docs and landing sites. An interactive product
  frontend is still Angular (ADR 0005). A second Astro app is fine under this ADR. Using
  Astro for a product app, or bringing in another framework, needs a new ADR.
- **No Nx Astro plugin.** There is no first-party `@nx/astro`, and the community
  `@nxtensions/astro` has historically trailed Nx majors. Astro apps are plain projects:
  a `project.json` defines `build`, `serve`, `preview` and `test` as `nx:run-commands`
  targets wrapping the Astro and Vitest CLIs, and carries the tags and `outputs`
  (`{workspaceRoot}/dist/{projectRoot}` for `build`). Target names follow Nx's own
  ecosystem convention — `serve` (not Astro's `dev` subcommand name) and `preview`,
  matching what `@nx/angular`, `@nx/vite`, and friends generate — so `nx serve <app>`
  and `nx preview <app>` work the same way across every app in the workspace regardless
  of framework. Only the underlying shell command (`astro dev`) uses Astro's own
  vocabulary.
- **Dependencies live in the root `package.json`,** under the single-version policy
  (ADR 0001, ADR 0003) that every other project follows. That includes `astro`, `sharp` and
  Tailwind. The app's own `package.json` holds its version (so Nx release can read and bump
  it), a description, and the dependencies only this app uses (the `@fontsource` font
  packages); see the 2026-10-06 amendment below.
- **Styling: Tailwind CSS v4,** wired through `@tailwindcss/vite` in `astro.config.mjs`
  (Astro's current setup, as `astro add tailwind` does it). Not the deprecated
  `@astrojs/tailwind` integration, and not Tailwind v3.
  - The design tokens are CSS custom properties in `src/styles/global.css`, and they are
    exposed as utilities through v4's CSS-first `@theme` block in that same file. There
    is no `tailwind.config.*` file.
  - Hand-written CSS is for art-directed pieces that utilities can't express (the
    blueprint grid, hairlines). There are no inline styles.
  - The archived site was on v3. It moves to v4 during the import, using
    `@tailwindcss/upgrade`, with a visual check for classes v4 renamed.
- **Layout and naming follow ADR 0010:** flat `apps/<name>`, so `apps/cybertec-io`.
- **Tags (ADR 0004):** `platform:frontend`, `type:app`, `domain:shared`.
  - `platform:frontend` applies ADR 0003's browser-bundle rules (the `zod` / `lodash` bans) to
    anything the site ships to the client.
  - `domain:shared` is a placeholder until a product-domain ADR says otherwise. Nothing
    imports an app, so it does not widen any boundary.
- **UI islands:** if an interactive island needs a component framework, use one Astro
  officially integrates with. There is no official Angular integration, so interactive
  pieces should be plain Astro components or vanilla TS where possible. Adding a UI
  framework integration (`@astrojs/react` or similar) needs an amendment to this ADR.
- **TypeScript:** the app's `tsconfig.json` extends Astro's strict preset and pulls in the
  workspace `paths` from `tsconfig.base.json`, so shared libs resolve.
- **Linting:** add `eslint-plugin-astro` to the root flat config, scoped to `**/*.astro`,
  with typed linting (ADR 0006) where the Astro parser supports it.
- **Testing:** Vitest. See ADR 0018 and the 2026-11-10 amendment below.
- **Deployment is out of scope of this decision.** The archived repo's deploy workflows and
  infra files were not carried over. Hosting is decided in the 2026-10-06 amendment below.

## Consequences

### Positive

- The existing site moves in without a rewrite and picks up workspace CI, linting, the
  coverage gate and shared libs.
- Content pages ship static HTML with near-zero client JS.
- ADR 0005's "one product frontend framework" rule stays intact.

### Negative / risks

- A second frontend toolchain: Vite, Astro and Tailwind next to Angular's builder. There
  are two build pipelines to upgrade, and Astro and Tailwind upgrades don't go through
  `nx migrate`. They're manual `package.json` bumps.
- Tailwind is in the root `package.json` and shared: the Astro site uses it through
  `@tailwindcss/vite`, and `gamers-source-core` through `@tailwindcss/postcss`. Both stay on the same
  version, so a Tailwind bump touches both build pipelines.
  Every Angular app is set up for Tailwind by default: the planned `ng-app` generator (#117) runs
  `ng-tailwind` unless `--skipTailwind` is set.
- A second test runner in the tree (see the ADR 0007 amendment).
- No Nx plugin, so no generators or migrations for Astro. For now that's acceptable with one
  app. If more Astro sites appear, write a thin in-repo generator, as `ts-lib` wraps `@nx/js`.
- Angular `type:ui` libs can't be consumed by Astro pages. Only framework-agnostic libs
  (`utils`, `types`, CSS or design tokens) can be shared with the site.

## More information

- ADR 0005 (`application-frameworks`): the "third stack needs a new ADR" rule this
  satisfies. It has an amendment pointing here.
- ADR 0007 (`jest-test-runner`): the Vitest exception for Astro, in its 2026-09-23
  amendment.
- ADR 0004 (`nx-module-boundaries`) and ADR 0010 (`app-directory-layout`): tags and
  placement.
- ADR 0003 (`frontend-bundle-hygiene`): applies to the site through `platform:frontend`.

## Amendment (2026-10-06): hosting and deploy (issue #76)

- **Host: Azure Static Web Apps** (static output only, so any static host would have worked).
- **Deploy trigger: merge to `main`,** which means the `develop` -> `main` promotion PR of
  ADR 0011. Production only moves on release. `.github/workflows/deploy-affected.yml`
  is the single deploy workflow for every app: it asks Nx for the affected apps with a
  `deploy` target and deploys each in a matrix job, so a new deployable app needs no new
  workflow. For `cybertec-io` it re-runs `cybertec-io:test` and `cybertec-io-e2e:e2e` on the
  merge commit, then runs the `cybertec-io:deploy` target, which depends on `build` and uses
  the shared `@cybertecpty/azure-plugin:swa-deploy` executor (issue #123). The executor runs
  `swa deploy` (`@azure/static-web-apps-cli`, a root devDependency per the single-version
  policy) against the single output folder the `build` target declares (`outputs`), and
  fails before calling it when that folder can't be resolved or `SWA_CLI_DEPLOYMENT_TOKEN`
  is missing, so every Static Web Apps app gets the same deploy target.
- **Secret:** `AZURE_STATIC_WEB_APPS_API_TOKEN`, stored on a GitHub environment named
  after the Nx project (`cybertec-io`), so a reviewer rule on that environment can gate deploys. The repo owner
  provisions and rotates it.
- **Domain:** `cybertec.io` (apex) is canonical and matches `site` in `astro.config.mjs`.
  `www.cybertec.io` redirects to it. That redirect and TLS are Static Web Apps custom-domain
  settings, not repo config.
- **Security headers** (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`) are set as `globalHeaders` in `public/staticwebapp.config.json`, which
  Astro copies into the build output.
- **Post-deploy smoke:** `cybertec-io-e2e:smoke` runs the same specs against the deployed URL (`metadata.baseUrl` in the app's `project.json`). When
  `BASE_URL` is set, `playwright.config.ts` skips the local `astro preview` webServer. The
  `smoke` target is uncached and has no `build` dependency, since it tests what is deployed.
- **App-specific dependencies (amendment to the dependencies rule above).** The `@fontsource`
  font packages are used only by `cybertec-io`, so they now live in
  `apps/cybertec-io/package.json`, and `apps/cybertec-io` is listed in `pnpm-workspace.yaml`
  so pnpm installs them. The rule going forward: a dependency used by exactly one app lives
  in that app's `package.json`; anything shared between projects, or used by tooling, stays in
  the root `package.json` under the single-version policy (ADR 0001, ADR 0003). `astro`,
  `sharp` and Tailwind stay in the root for now. The workspace file lists the app explicitly
  rather than `apps/*`, so other apps and the e2e projects stay out until they need it.

## Amendment (2026-10-15): analytics (issue #91)

- Status: accepted
- Deciders: djmcgrath
- Implemented by: the beacon in `apps/cybertec-io/src/layouts/BaseLayout.astro`; PR #121

### Decision

- **Astro content sites use Cloudflare Web Analytics,** not Azure Application Insights, even
  though they are hosted on Azure. Use the manual JS-snippet mode: DNS isn't proxied through
  Cloudflare, and the snippet works on any host. Each site gets its own Cloudflare site
  token. The token is public, so it lives in the layout source, not in a secret.
- **Cookieless, no consent banner.** A content site must not add analytics that set cookies
  or need consent. The beacon loads as a deferred `type="module"` script, so the Lighthouse
  gate (≥ 95, LCP < 2.0s, CLS < 0.05) still applies.

### Considered options

1. **Cloudflare Web Analytics.** Free, cookieless, about a 5 KB beacon, no infrastructure.
2. **Azure Application Insights.** Matches the hosting provider. But its browser SDK sets
   `ai_user` and `ai_session` cookies by default, and `disableCookiesUsage` gives up the
   user and session counts that are most of its value. It is much heavier, which puts the
   Lighthouse gate at risk. It also needs a billable Log Analytics workspace. Its strengths
   are distributed tracing, dependency tracking and exception correlation, and a static
   page uses none of them.
3. **No analytics.** Reasonable for a one-screen site, but it leaves no way to see whether
   the site is reached at all.

### Scope

- This covers static content sites only. Observability for the Angular and NestJS product
  apps (ADR 0005) is a separate, undecided choice. Application Insights is the likely
  candidate there, but that needs its own ADR.
- Swapping this for a cookie-setting tool, or one that needs a consent banner, needs a
  further amendment.

## Amendment (2026-11-10): Astro sites are ordinary Vitest projects (#208)

- Status: accepted
- Deciders: djmcg
- Implemented by: issue #208; ADR 0018

ADR 0018 moved every TypeScript project to Vitest, so the Astro site no longer tests with a
runner of its own. "Testing: Vitest. See the ADR 0007 amendment of the same date" in the locked
parameters now points at ADR 0018 instead.

- **No exception remains.** The site's `vitest.config.ts` follows the workspace conventions, and
  its spec files take the same ESLint block as every other project (ADR 0008, 2026-11-10
  amendment). The path-glob list that scoped Vitest to `apps/cybertec-io` is gone.
- **What stays Astro-specific** is what ADR 0018 kept from ADR 0007's 2026-09-23 amendment: the
  coverage exemption for a site with no `src/**/*.ts` module, the build-output assertions with
  `test` depending on `build`, and `.astro` files staying out of coverage.
