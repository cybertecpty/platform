import { expectTypeOf } from 'expect-type';

import type { AbstractConstructor, Constructor } from './classes';

abstract class Base {
  abstract run(): void;
}

class Concrete {
  constructor(readonly id: string) {}
}

expectTypeOf<typeof Concrete>().toExtend<Constructor<Concrete>>();

// An abstract class satisfies only the abstract constructor type.
expectTypeOf<typeof Base>().toExtend<AbstractConstructor<Base>>();
expectTypeOf<typeof Base>().not.toExtend<Constructor<Base>>();
