# `dotnet-lib` generator

Creates a backend .NET class library that follows ADRs 0004, 0009 and 0017 without hand-editing: placement and name, tags, PascalCase assembly name and root namespace, and an entry in the root solution.

## What it does

- Derives the project's directory (`libs/{domain}[/{subdomain}...]/[{group}/]{type}`, or `apps/{app}/...` without a group with `--app`, ADR 0023) and kebab-case Nx name with the shared `@cybertecpty/nx-utils` helpers, as `ts-lib` does.
- Writes a `project.json` beside the `.csproj` with the explicit `name` and its tags (`platform:backend`, `type:{type}`, `domain:{domain}`, plus `app:{app}` with `--app`, or `app:any` for a product domain without it, so any app may use the library (ADR 0004)). The tags come from the options, never from the `.csproj`, and an `app:`, `domain:`, `platform:` or `type:` tag in `--tags` is rejected. The explicit `name` keeps the Nx name kebab-case while the `.csproj` stays PascalCase.
- Writes `{AssemblyName}.csproj`, where the assembly name and root namespace are the PascalCase form of the Nx name (`gaming-collection-api` becomes `GamingCollectionApi`). An `api` library also references `Microsoft.AspNetCore.App`. The target framework, package versions and the `tests/**` exclusion come from `Directory.Build.props`, so the file does not repeat them.
- For an `api` library, also writes `Endpoints/{Name}Endpoints.cs`: the constant naming the domain's OpenAPI document and a `Map{Name}Endpoints` method that groups its endpoints under it.
- For an `api` library, adds its `AddOpenApi` and `Map…Endpoints` lines to the host's `{App}Endpoints.cs`, above the `// dotnet-lib:` marker comments. Throws when the file or a marker is missing.
- For an `api` library, references it from the host's `.csproj` with `dotnet add reference`. The host is the backend app that serves the endpoints: `--host`, or else the only one, or else the one you pick. Throws when there is none, or when a non-interactive run has several.
- For an `api` library outside the `shared` domain, creates the domain's types lib with `ts-lib` if it has none, and runs [`dto-types`](../dto-types/README.md) on it. Throws when another app owns the types lib.
- Lists a new domain in `domain-families.json`, which `DEP_CONSTRAINTS` builds its boundary row from. See [`addMissingDomainRow`](../../../../../../nx/utils/src/lib/add-missing-domain-row.ts).
- After the files are written, runs `dotnet sln Platform.slnx add` to list the project in the root solution, in a solution folder that mirrors its directory. This needs the .NET SDK pinned in `global.json` on the path.
- The schema accepts only `api`, `infra`, `services` or `utils` as `type`. Throws, writing nothing, when `domain` is missing, malformed or a subdomain whose boundary row cannot be added, when `group` is given outside the `shared` domain, when `app` is not an app folder under `apps/` that holds a backend `type:app` project, or when a project already exists at that directory.

It does not create a test project or an ASP.NET Core app.

## Usage

```bash
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib {type} --domain={domain} [--group={group}] [--app={app}] [--host={project}]
```

## Options

| Option       | Type    | Required | Default | Notes                                                                                                                        |
| ------------ | ------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `type`       | string  | yes      | -       | Positional 0. `api` \| `infra` \| `services` \| `utils`.                                                                     |
| `domain`     | string  | yes      | -       | Product domain, optionally with `/`-separated subdomains. A domain with no boundary row in `DEP_CONSTRAINTS` gets one added. |
| `group`      | string  | no       | -       | Distinguishes siblings of the same type. May nest by `/`. `shared` domain only.                                              |
| `app`        | string  | no       | -       | The backend app that owns the library (ADR 0023): placed under `apps/{app}` and tagged `app:{app}`.                          |
| `host`       | string  | no       | -       | `api` only: the backend app that serves the endpoints: `--host`, or else the only one, or else the one you pick.             |
| `skipFormat` | boolean | no       | `false` | Skip formatting the generated files.                                                                                         |

## Examples

```bash
# libs/gaming-collection/api, project gaming-collection-api, assembly GamingCollectionApi
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib api --domain=gaming-collection

# libs/billing/checkout/services, tagged app:any and domain:billing/checkout
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib services --domain=billing/checkout

# apps/gamers-source/gaming-collection/services, tagged app:gamers-source
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib services --domain=gaming-collection --app=gamers-source
```
