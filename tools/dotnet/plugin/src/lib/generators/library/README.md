# `dotnet-lib` generator

Creates a backend .NET class library that follows ADRs 0004, 0009 and 0017 without hand-editing: placement and name, tags, PascalCase assembly name and root namespace, and an entry in the root solution.

## What it does

- Derives the project's directory (`libs/{domain}[/{subdomain}...]/[{group}/]{type}`, or `apps/{app}/...` with `--app`, ADR 0023) and kebab-case Nx name with the shared `@cybertecpty/nx-utils` helpers, as `ts-lib` does.
- Writes a `project.json` beside the `.csproj` with the explicit `name` and its tags (`platform:backend`, `type:{type}`, `domain:{domain}`, plus `app:{app}` with `--app`, or `app:any` for a product domain without it, so any app may use the library (ADR 0004)). The tags come from the options, never from the `.csproj`. The explicit `name` keeps the Nx name kebab-case while the `.csproj` stays PascalCase.
- Writes `{AssemblyName}.csproj`, where the assembly name and root namespace are the PascalCase form of the Nx name (`gaming-collection-api` becomes `GamingCollectionApi`). An `api` library also references `Microsoft.AspNetCore.App`. The target framework, package versions and the `tests/**` exclusion come from `Directory.Build.props`, so the file does not repeat them.
- For an `api` library, also writes `Endpoints/{Name}Endpoints.cs`: the constant naming the domain's OpenAPI document and a `Map{Name}Endpoints` method that groups its endpoints under it.
- For an `api` library whose domain has no types lib, runs [`types-lib`](../types-lib/README.md), passing `--host`. With `--app` naming an app with no frontend project, it skips the types lib and says why, as it does when another project already has the types lib's name.
- For an `api` library whose domain has a types lib, adds the library to that lib's `implicitDependencies`, references it from the host in the `typesgen` target and prints the line that maps its endpoints.
- After the files are written, runs `dotnet sln Platform.slnx add` to list the project in the root solution, in a solution folder that mirrors its directory. This needs the .NET SDK pinned in `global.json` on the path.
- Throws, writing nothing, when `type` is not `api`, `infra`, `services` or `utils`, when `domain` is missing or malformed, when `app` is not an app folder under `apps/` that holds a backend `type:app` project, or when a project already exists at that directory.

It does not create a test project or an ASP.NET Core app.

## Usage

```bash
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib {type} --domain={domain} [--group={group}] [--app={app}] [--host={project}]
```

## Options

| Option       | Type    | Required | Default | Notes                                                                                               |
| ------------ | ------- | -------- | ------- | --------------------------------------------------------------------------------------------------- |
| `type`       | string  | yes      | -       | Positional 0. `api` \| `infra` \| `services` \| `utils`.                                            |
| `domain`     | string  | yes      | -       | Product domain, optionally with `/`-separated subdomains.                                           |
| `group`      | string  | no       | -       | Distinguishes siblings of the same type in a domain. May nest by `/`.                               |
| `app`        | string  | no       | -       | The backend app that owns the library (ADR 0023): placed under `apps/{app}` and tagged `app:{app}`. |
| `host`       | string  | no       | -       | `api` only: the host app of a new types lib (see `types-lib`).                                      |
| `skipFormat` | boolean | no       | `false` | Skip formatting the generated files.                                                                |

## Examples

```bash
# libs/gaming-collection/api, project gaming-collection-api, assembly GamingCollectionApi
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib api --domain=gaming-collection

# libs/billing/checkout/pricing/services, tagged app:any and domain:billing-checkout
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib services --domain=billing/checkout --group=pricing

# apps/gamers-source/gaming-collection/services, tagged app:gamers-source
pnpm nx g @cybertecpty/dotnet-plugin:dotnet-lib services --domain=gaming-collection --app=gamers-source
```
