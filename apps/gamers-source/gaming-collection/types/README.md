# gaming-collection-types

TypeScript types for the `gaming-collection` domain. It holds types only, with no runtime code.

## Generated API types

The types in `src/lib/generated/` come from the API's `gaming-collection` OpenAPI document
(ADR 0017). They are not committed or hand-edited: change the C# and regenerate.

```ts
import type { components } from '@cybertecpty/gaming-collection-types';

type CollectionDetails = components['schemas']['CollectionDetails'];
```

```bash
pnpm exec nx dto-types gaming-collection-types
```

Tasks that depend on this lib run it automatically. A running `serve` does not pick up a
later C# change.
