# `dto-types` generator

Configures an existing `type:types` lib to generate its TypeScript DTO types from the host app's OpenAPI document (ADR 0017). `dotnet-lib` runs it for a new `api` lib.

## What it does

- Adds a `dto-types` target that builds the host, then writes `src/lib/generated/{domain}.ts` from the host's `{assembly}_{domain}.json` document. The domain comes from the lib's `domain:` tag, with a subdomain's `/` written as a hyphen in both names. The settings every such target shares are in `targetDefaults` in `nx.json`.
- Adds the domain's `api` libs, whichever app owns them, and `dotnet-api-utils` if the workspace has it, as implicit dependencies. Existing ones are kept.

- Exports the generated types from the lib's `src/index.ts`, creating the file if it is missing. Its other exports are kept.

It does not create the lib, reference the `api` libs from the host or change the host's `Program.cs`.

It throws when the project is not a `type:types` lib or has no `domain:` tag, the host is not a backend `type:app` project, or the host has no `.csproj`.

## Usage

```bash
pnpm nx g @cybertecpty/dotnet-plugin:dto-types --project={project} --host={host}
```

## Options

| Option       | Type    | Required | Default | Notes                                              |
| ------------ | ------- | -------- | ------- | -------------------------------------------------- |
| `project`    | string  | yes      | -       | The types lib to configure.                        |
| `host`       | string  | yes      | -       | The backend app project that serves the endpoints. |
| `skipFormat` | boolean | no       | `false` | Skip formatting files.                             |
