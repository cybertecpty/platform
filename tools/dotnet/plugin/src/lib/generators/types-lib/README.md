# `types-lib` generator

Creates a domain's generated types lib (ADR 0017): a `type:types` lib whose TypeScript types come from the host app's OpenAPI document. `dotnet-lib` runs it for the first `api` lib of a domain.

## What it does

- Creates `{domain}-types` with `ts-lib` (`platform:shared`, `type:types`, `domain:{domain}`, plus `app:{app}` with `--app`) at `libs/{domain}/types`, or `apps/{app}/{domain}/types`, without upstream's sample source and test setup.
- Exports `src/lib/generated/{domain}.ts` from the entry point and writes a README.
- Adds the domain's `api` libs and `dotnet-api-utils` as implicit dependencies.
- Writes the `dto-types` target naming the host. The settings every such target shares are in `targetDefaults` in `nx.json`.
- Prints what is left to do in the host's `Program.cs`: registering the document and mapping the endpoints, plus adding `Microsoft.Extensions.ApiDescription.Server` if the `.csproj` lacks it.

It does not reference the `api` libs from the host's `.csproj`: `dotnet-lib` does that for each one it creates. Reference a library made by hand, or before its host existed, with `dotnet add reference`.

It throws when the domain already has a types lib (one with a `dto-types` target, or at the folder above) or no `api` lib, when another project has the lib's name (another app's types lib, or `types` for the `shared` domain), when `--host` is not a backend `type:app` project of the app, or when `--app` has no frontend app project.

## Choosing the host

`--host` names it. Without the option:

| Case                                                  | Behaviour                                |
| ----------------------------------------------------- | ---------------------------------------- |
| App-owned lib, one backend project                    | Uses it                                  |
| App-owned lib, several                                | Asks which one                           |
| Shared lib                                            | Asks among all backend apps, or none yet |
| None yet, or a non-interactive run that has to choose | Writes nothing and prints the command    |

## Usage

```bash
pnpm nx g @cybertecpty/dotnet-plugin:types-lib --domain={domain} [--app={app}] [--host={project}]
```

## Options

| Option       | Type    | Required | Default | Notes                                                     |
| ------------ | ------- | -------- | ------- | --------------------------------------------------------- |
| `domain`     | string  | yes      | -       | Product domain, optionally with `/`-separated subdomains. |
| `app`        | string  | no       | -       | The app that owns the lib (ADR 0023).                     |
| `host`       | string  | no       | -       | The backend app project that serves the endpoints.        |
| `skipFormat` | boolean | no       | `false` | Skip formatting the generated files.                      |
