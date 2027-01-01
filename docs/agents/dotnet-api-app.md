# Custom .NET API app requirements

What an ASP.NET Core API app must provide. No generator exists for one, so set it up by hand and
check it against this list. `apps/gamers-source/api` is the working example.

`{app}` is the app's folder name under `apps/`, and `{App}` is its PascalCase form
(`gamers-source`, `GamersSource`).

## Project

- The app is in `apps/{app}/api` (ADR 0010).
- `project.json` sits beside the `.csproj`, sets `name` to `{app}-api` and marks the `run` target
  `continuous` (ADR 0017).
- Its tags are `platform:backend`, `type:app` and `app:{app}`, with no `domain:` tag (ADR 0004).
- A new `app:{app}` has its own row in `tools/nx/utils/src/lib/dep-constraints-const.mts`, allowing
  `app:{app}`, `app:any` and `domain:shared` (ADR 0004). Without the row, nothing limits what the
  app references.
- The project file is `{App}Api.csproj`, uses `Microsoft.NET.Sdk.Web`, and enables `Nullable` and
  `ImplicitUsings`. The target framework and analyzer settings come from `Directory.Build.props`
  (ADR 0017).
- It references `Microsoft.AspNetCore.OpenApi`, `Microsoft.Extensions.ApiDescription.Server` and
  `libs/shared/dotnet/api/utils` (ADR 0017, ADR 0024).
- `Platform.slnx` lists it: `dotnet sln Platform.slnx add apps/{app}/api/{App}Api.csproj`
  (ADR 0017).

## Host code

- `{App}Endpoints.cs` has `Add{App}Documents` and `Map{App}Endpoints`, holding the marker comments
  `// dotnet-lib: documents` and `// dotnet-lib: endpoints` (ADR 0017, 2026-12-29 amendment).
- At least one OpenAPI document is registered. With the `ApiDescription.Server` reference and none,
  the build fails (see [Open questions](#open-questions)).
- `Program.cs` calls `AddApiErrors()` before `Build()` and `UseApiErrors()` first in the pipeline,
  and has no error handling of its own (ADR 0024).
- `Program.cs` calls `Add{App}Documents()`, and `Map{App}Endpoints()` on
  `app.MapGroup(string.Empty).ProducesApiProblems()` (ADR 0017, ADR 0024). An endpoint library
  mapped directly on `app` loses its problem responses in the OpenAPI document, and nothing
  detects it.
- JSON number handling is `JsonNumberHandling.Strict` (ADR 0017, 2026-12-23 amendment).

## Launch settings

`Properties/launchSettings.json` has this shape (current practice, see
[Open questions](#open-questions)):

- The first profile is `http`, which `run` uses. An `https` profile lists the HTTPS URL and the
  same HTTP URL.
- Each profile has `commandName: "Project"`, `launchBrowser: false` and
  `ASPNETCORE_ENVIRONMENT: "Development"`.
- The HTTP port is one no other app uses.

## Checks

- `pnpm exec nx run-many -t build check-boundaries format-check -p {app}-api` passes. The targets
  are inferred, so `project.json` declares none of them. The build is also the lint gate: warnings
  are errors (ADR 0017, ADR 0019).
- The app has no test project. Logic goes in libs, which have the tests (ADR 0017, ADR 0004).
- With the API running, a request to an unknown path returns `404` with
  `content-type: application/problem+json` (ADR 0024).

## When the app hosts `api` libs

- `dotnet-lib` adds each lib's lines above the markers (ADR 0017).
- Each endpoint has a group name. One without appears in every domain's OpenAPI document
  (`docs/agents/conventions.md` §11).
- Paths, operation names and payloads follow ADR 0020.
- A host that maps validated endpoints calls `AddValidation()` itself, and the request types are
  `public`. Without both, requests are accepted unvalidated with no error (ADR 0024).

## When a frontend uses the API

These come from #416, and no ADR records them.

- The frontend's `serve` target lists `{app}-api:run` in `dependsOn`. The frontend has no
  `implicitDependencies` entry for the API: that would make its `build` need the .NET SDK and
  rebuild on every API change.
- Its dev proxy sends `/api` to the HTTP URL in the API's `launchSettings.json`, and strips the
  `/api` prefix. API routes do not include it.
- The port's source of truth is `launchSettings.json`. Every copy of it, such as `proxy.conf.json`,
  matches.
- Check the proxy by response headers, not status: `server: Kestrel` and
  `content-type: application/json` (or `problem+json`). The Angular dev server answers an
  unproxied path with `index.html` and `200`.

## Libs and test projects

- A backend lib is scaffolded with `@cybertecpty/dotnet-plugin:dotnet-lib`, which derives its Nx
  name, folder and assembly name together (ADR 0009, ADR 0017, #219). A framework-dependent helper
  is `type:utils` with `platform:backend` (ADR 0004).
- A test project is written by hand in the lib's `tests/` folder, tagged `type:testing` with
  `platform:backend` and the lib's other tags, and added with
  `dotnet sln Platform.slnx add --solution-folder` (ADR 0017).
- It measures only its own project (`X.Tests` covers `X`), with an 80% line floor under `CI`, and
  references no app project (ADR 0017, ADR 0004).

## Moving a .NET project

`@nx/workspace:move` leaves `.csproj` `ProjectReference` paths, `Platform.slnx`, proxy configs and
docs unchanged. Edit them by hand, then run `dotnet restore`.

## Open questions

No ADR decides these. The text above states current practice where there is one.

- **An app with no endpoints.** Which document does it register? `services.AddOpenApi();` in
  `Add{App}Documents` builds. Turning off document generation until the first `api` lib is the
  other option.
- **Frontend wiring.** Should an ADR record the `serve`, proxy and port rules from #416?
- **Launch settings and ports.** Is the shape above a rule, and how is a new app's port chosen?
- **Host check.** Should a check require endpoint libraries to be mapped on the problem group?
- **Backend logging.** ADR 0021 covers TypeScript only.
- **Release and deployment.** ADR 0011 keeps .NET apps out of releases until a path is decided.
- **HTTPS redirection and `MapOpenApi`.** `gamers-source-api` calls `UseHttpsRedirection()`, and
  `MapOpenApi()` in Development only. Are both required of every API?
