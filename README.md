# platform

The CyberTec platform monorepo, built by Daniel McGrath: an [Nx](https://nx.dev) workspace with a
web site, an early-stage video game collection manager and the shared libraries and tooling behind
them. The main stack is Angular with NgRx Signals, .NET, Astro, Tailwind CSS and Azure.

## How I build with agents

Most code here is written by coding agents (Claude Code) working under my direction. Agents commit
and open pull requests under a separate bot identity, and each of their pull requests into
`develop` needs my approval before it merges. Agents have no way around that gate.

- [ADR 0014](docs/adr/0014-agentic-development-workflow.md) records the workflow and why it is
  built this way.
- [`.claude/skills/`](.claude/skills/) holds the agent skills. I maintain the ones for this repo's
  own workflow, such as `commit-push-pr`, `review-pr` and `session-retrospect`; the `nx-*`,
  `monitor-ci` and `link-workspace-packages` skills come from Nx.

I also use [Matt Pocock's skills](https://github.com/mattpocock/skills) for parts of the workflow,
such as turning plans into tickets and reviewing changes. I close sessions with a retrospective
(`session-retrospect`) that records durable lessons in the docs, decision records or issues, with
my approval for each write.

## What's here

| Project                               | What it is                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [`cybertec-io`](https://cybertec.io)  | My personal site, built with Astro and Tailwind CSS and hosted on Azure Static Web Apps.        |
| [`gamers-source`](apps/gamers-source) | A video game collection manager, at an early stage: an Angular app shell and a .NET API.        |
| [Shared libraries](libs/shared)       | Angular configuration, logging, routing and data access, .NET API utilities and test helpers.   |
| Nx plugins, under [`tools/`](tools)   | Generators and executors for Angular, NgRx, .NET, Azure, Tailwind CSS, releases and Nx plugins. |

## Engineering highlights

- **Custom Nx generators and executors** ([`tools/`](tools)) scaffold projects, stores and
  components, and run deploys and boundary checks.
- **Types generated from .NET** ([ADR 0017](docs/adr/0017-dotnet-backend.md)): TypeScript types
  come from the API's OpenAPI document, so the C# code is their one source.
- **Enforced module boundaries** for [TypeScript](docs/adr/0004-nx-module-boundaries.md) and
  [.NET](docs/adr/0019-dotnet-module-boundaries.md) projects.
- **Testing and quality gates**: [Vitest](docs/adr/0018-vitest-test-runner.md) for unit tests, and
  [Playwright with accessibility and Lighthouse checks](docs/adr/0016-e2e-and-quality-gates.md) on
  `cybertec-io`.
- **Releases and deploys**: [a custom release flow](docs/adr/0011-release-flow.md) that goes
  through a reviewed pull request, and a
  [workflow that deploys only the affected apps](.github/workflows/deploy-affected.yml).

## Prerequisites

- **Node 24** (the version CI runs).
- **pnpm** — this workspace uses pnpm exclusively. Enable it once with `corepack enable`; the
  pinned version comes from `package.json`'s `packageManager` field. `npm` and `yarn` are
  blocked by a `preinstall` guard.
- **.NET SDK**, the version `global.json` pins (a later feature band of the same major also works).
  The frontend needs it too: its types for the backend are generated from the .NET API.
- **Docker**, running, for the database tests.

Install dependencies with `pnpm install`.

In a fresh clone or worktree, then generate the API types:

```bash
pnpm exec nx run-many -t dto-types
```

The generated files are not committed (ADR 0017). Without this step the editor flags their imports
until a build, serve, test, lint or typecheck task has generated them.

## Pre-commit formatting

`pnpm install` sets up a `husky` `pre-commit` hook that runs `lint-staged` — staged
JS/TS files get ESLint autofix for mechanical rules only, then `nx format:write`, other supported files get
`nx format:write`, and the changes are re-staged so the commit lands clean. It's a
convenience backstop; CI (`nx format:check`, `nx affected -t lint`) is the real gate.
Bypass it with `git commit --no-verify`. The hook runs through `sh`, which Git for
Windows installs.

## Docs

- `docs/adr/` — architecture decision records.
- `docs/releasing.md` — beginner's guide to cutting a release.
- `docs/agents/` — how coding agents work in this repo (conventions, principles, issue tracker).

## Releases

Cutting a release (versioning, changelog, tagging, and opening the promotion PR into `main`) is
done with the custom `release` generator — start with the
[releasing guide](docs/releasing.md), then see [its README](tools/release/plugin/src/lib/generators/release/README.md) for usage and options,
and [ADR 0011](docs/adr/0011-release-flow.md) for why the flow is shaped this way.
