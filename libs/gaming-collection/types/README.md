# gaming-collection-types

TypeScript types for the `gaming-collection` part of the backend API (ADR 0017).

```ts
import type { components } from '@cybertecpty/gaming-collection-types';

type CollectionDetails = components['schemas']['CollectionDetails'];
```

The types in `src/lib/generated/` come from the API's `gaming-collection` OpenAPI document. They
are not committed or hand-edited: change the C# and regenerate.

```bash
pnpm exec nx typesgen gaming-collection-types
```

Frontend tasks that depend on this lib run it automatically. A running `serve` does not pick up a
later C# change.

The target and the backend dependencies are inferred from [`typesgen.json`](typesgen.json) by
[`dotnet-plugin`](../../../tools/dotnet/plugin/README.md#generated-types).
