import { expectTypeOf } from 'expect-type';

import type { HttpProtocol } from './url';

expectTypeOf<HttpProtocol>().toEqualTypeOf<'http:' | 'https:'>();
