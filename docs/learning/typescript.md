# TypeScript study guide

Reading material for learning TypeScript and JavaScript language features. It is not a rule file
and agents do not need to load it. The examples are generic and are not tied to any particular codebase, so they
stay correct as code changes. It follows the same conventions as `dotnet.md` in this folder.

## How entries are written

- **By topic, not by date.** Add to an existing topic before starting a new one.
- **One entry per concept:** what it is in a sentence or two, why it is used, a short generic
  example, then a few "Check yourself" questions. The answers are folded away so you can cover them
  and test recall.
- **Generic examples only.** Use made-up types such as `Order` or `Product`. Do not quote or link to
  a specific project's code, files or decision records.
- **Plain language.** Say which language version introduced a feature when that helps you date it.
- **Mark anything unverified.** Say so, instead of stating it as fact.

## Language basics

### Defaults in destructuring apply only to `undefined`

A default in a destructuring pattern is used when the value is `undefined`, and only then:

```ts
const { a = 1, b = 2, c = 3 } = { a: undefined, b: null, c: 0 };
// a === 1, b === null, c === 0
```

`null`, `0`, `''` and `false` are all kept. Default parameter values work the same way. To fall back
on both `null` and `undefined`, use the nullish coalescing operator `??` after reading the value:
`const b = obj.b ?? 2`.

Merging with spread is different. Spread copies every own property, including one whose value is
`undefined`, so it overwrites the default:

```ts
const defaults = { size: 10 };
const options = { size: undefined };

({ ...defaults, ...options }).size; // undefined
const { size = 10 } = options; // 10
```

**Check yourself**

<details>
<summary>What does <code>const { n = 5 } = { n: null }</code> give for <code>n</code>?</summary>

`null`. Only `undefined` triggers the default.

</details>

<details>
<summary>What is <code>({ ...{ n: 5 }, ...{ n: undefined } }).n</code>?</summary>

`undefined`. The second spread has the property, so its value wins.

</details>

### Skipping elements in array destructuring

Leave a hole in the pattern to skip an element. No variable is declared for it:

```ts
const [, total] = ['Order', 42]; // total === 42
const names = Object.entries({ a: 1, b: 2 }).map(([name]) => name);
const amounts = Object.entries({ a: 1, b: 2 }).map(([, amount]) => amount);
```

A placeholder such as `_` is an ordinary variable, so an unused-variable lint rule can report it
unless it is configured to ignore that name. A hole gives the rule nothing to report. Trailing
elements need no hole: stop the pattern at the last one you use.

**Check yourself**

<details>
<summary>What is <code>c</code> after <code>const [, , c] = [1, 2, 3]</code>?</summary>

`3`. Each comma with nothing before it skips one element.

</details>

### Conditional spread

To add a property to an object only when it has a value, spread a conditional:

```ts
const result = {
  id,
  ...(note !== undefined && { note })
};
```

Spreading `false` adds nothing, so `note` is absent from the object rather than present with the
value `undefined`. That matters when a type declares `note?: string` and forbids an explicit
`undefined` (the `exactOptionalPropertyTypes` option), and when a strict equality check such as
Vitest's `toStrictEqual` tells the two apart.

**Check yourself**

<details>
<summary>What does <code>{ ...(false) }</code> evaluate to?</summary>

An empty object. Spreading a non-object such as `false` adds no properties.

</details>

### Spreading a large array into a call

Spreading an array into a function call passes each element as a separate argument, and arguments
take up room on the call stack. A large enough array throws `RangeError`:

```ts
const orderIds = new Array<number>(200_000).fill(1);
const all: number[] = [];

all.push(...orderIds); // RangeError: Maximum call stack size exceeded

for (const id of orderIds) all.push(id); // fine
const copy = [...orderIds]; // fine: an array literal is not a call
```

- **No fixed limit:** it depends on the stack size and on how deep the call already is, so code that
  works in a test can fail elsewhere.
- **The same applies to** `Math.max(...values)` and a rest-parameter function called with a spread.
  Take an array parameter instead when the size is not bounded.

**Check yourself**

<details>
<summary>Why can <code>Math.max(...prices)</code> fail for a large array?</summary>

Each element becomes its own argument, and they can exceed the call stack. A loop or `reduce` over
the array does not.

</details>

### A plain object already has some keys

An object literal inherits properties from `Object.prototype`, so using one as a lookup table finds
names that were never added:

```ts
const stock: Record<string, number> = {};

stock['constructor']; // a function, not undefined
'constructor' in stock; // true
Object.hasOwn(stock, 'constructor'); // false
```

- **Ask about own properties** with `Object.hasOwn` (ES2022) when the key comes from outside the code.
- **Or avoid the problem:** a `Map` has no inherited entries, and `Object.create(null)` makes an object
  with no prototype.

**Check yourself**

<details>
<summary>Why can <code>if (stock[name])</code> be true for a name nobody added?</summary>

The lookup continues to the prototype, where names such as <code>constructor</code> and
<code>toString</code> exist.

</details>

### `$` patterns in a replacement string

When the second argument of `String.prototype.replace` (or `replaceAll`) is a string, some `$`
sequences in it are expanded instead of copied: `$&` is the match, `` $` `` is the text before it,
`$'` is the text after it and `$$` is a single `$`. A function's return value is inserted as is.

```ts
const template = 'run: TODO;';
const command = "echo $'done'";

template.replace('TODO', command); // "run: echo ;done';"
template.replace('TODO', () => command); // "run: echo $'done';"
```

Pass a function whenever the replacement is text you did not write as a pattern, such as code, a
path or user input.

**Check yourself**

<details>
<summary>What does <code>'a-b'.replace('-', '$$')</code> return?</summary>

<code>a$b</code>: <code>$$</code> stands for one dollar sign.

</details>

## Types

### `Parameters<F>` on an overloaded function

`Parameters<F>` gives the parameter types of a function type. When the function has several
**overloads**, TypeScript uses the **last** signature:

```ts
declare function read(id: string): string;
declare function read(id: string, raw: true): Uint8Array;

type ReadParams = Parameters<typeof read>; // [id: string, raw: true]
```

That can be useful when the last overload is the one you want (a library whose final overload is
the JSON-returning form, say), and surprising when it is not. State it in a comment where the type
is used, so nobody "fixes" it later.

**Check yourself**

<details>
<summary>Which overload does <code>Parameters</code> pick?</summary>

The last one declared.

</details>

### Type guards and `unknown`

Values from outside the program, such as a caught error or a parsed JSON body, are `unknown`.
TypeScript will not let you read members from `unknown`, so you narrow it first. A **type guard** is
a function whose return type is a type predicate:

```ts
function isOrder(value: unknown): value is Order {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { id, total } = value as Record<string, unknown>;

  return typeof id === 'string' && typeof total === 'number';
}
```

Where it returns `true`, the caller sees `value` as an `Order`. A function that merely returns
`boolean`, such as Lodash's `isPlainObject`, does not narrow anything. Keep a guard shallow and
check only the members the code relies on. A strict check that rejects a slightly off body throws
away the parts that were fine.

**Check yourself**

<details>
<summary>Why does <code>value is Order</code> narrow the caller's type when <code>boolean</code> does not?</summary>

The predicate tells the compiler that a `true` result means the value has that type. A plain
`boolean` carries no information about the value.

</details>

A guard or assertion is only as true as what it checks. To require certain properties, loop over
the required names, not over what the object happens to have:

```ts
function assertFilled<K extends string>(
  value: Partial<Record<K, string>>,
  keys: K[]
): asserts value is Record<K, string> {
  for (const key of keys) {
    if (value[key] === undefined) {
      throw new Error(`Missing ${key}`);
    }
  }
}
```

A version that loops over `Object.entries(value)` never visits an absent property, so it passes
while the caller is told the property is there.

**Check yourself**

<details>
<summary>An assertion checks every entry of an object for <code>undefined</code>. What does it miss?</summary>

Properties the object does not have at all. They produce no entry.

</details>

A declared type is not a check either. Types are erased when the code is compiled, so annotating
input from outside the program changes nothing about what arrives. A command-line parser, for
instance, may hand an option declared as a `string` to your code as `true` when it has no value, or
as an array when it is repeated (this depends on the parser):

```ts
interface Options {
  region?: string;
}

function normalise({ region }: Options) {
  return region?.trim(); // compiles; throws a TypeError if `region` is `true` or an array
}
```

Where the value can really be something else, type it as `unknown` and narrow it before use.

**Check yourself**

<details>
<summary>An option is typed <code>string</code>. Why can <code>.trim()</code> on it still throw?</summary>

The annotation is only a claim made to the compiler. Nothing checks it when the program runs.

</details>

### `satisfies` versus a type annotation

Both check a value against a type, but they differ in what the variable's type becomes. A
`: Type` annotation **replaces** the value's own type with the declared one, which widens narrow
literals. `satisfies` (TypeScript 4.9) only **checks** the value, including typos in property names,
and keeps the type the compiler inferred:

```ts
type Settings = { mode: 'dev' | 'prod'; port?: number };

const annotated: Settings = { mode: 'dev', port: 3000 };
annotated.mode; // 'dev' | 'prod'
annotated.port; // number | undefined

const checked = { mode: 'dev', port: 3000 } satisfies Settings;
checked.mode; // 'dev'
checked.port; // number

const typo = { mode: 'dev', prot: 3000 } satisfies Settings; // error: 'prot' is not in Settings
```

Use `satisfies` for a constant, such as a configuration object, that must match a type where it is
declared while code that reads it still sees the exact values. Use an annotation when you want the
wider type on purpose, for example a variable you will reassign with other members of the union.

**Check yourself**

<details>
<summary>What does <code>satisfies</code> keep that a <code>: Type</code> annotation drops?</summary>

The inferred type of the value, including narrow literal types such as `'dev'` and which optional
members are present. The annotation replaces it with the declared type.

</details>

<details>
<summary>Does <code>satisfies</code> still catch a misspelled property?</summary>

Yes. It checks the value against the type, so an unknown property is an error, just as it is with
an annotation.

</details>

### `as const` keeps a literal type

A string property in an object stored in a variable gets the type `string`, because the property
could be reassigned later. `as const` (TypeScript 3.4) on the value keeps the literal type.

```ts
declare function ship(order: { method: 'air' | 'sea' }): void;

const wide = { method: 'air' };
ship(wide); // error: 'string' is not assignable to '"air" | "sea"'

const narrow = { method: 'air' as const };
ship(narrow); // OK

ship({ method: 'air' }); // OK: a literal written in place is checked against the parameter type
```

So moving an object literal out of a call and into a variable can stop it compiling.

**Check yourself**

<details>
<summary>Why does the call with a literal written in place compile without <code>as const</code>?</summary>

The parameter type is known where the literal is written, so the compiler infers `'air'` rather than
`string`.

</details>

### A `boolean` type that yields `undefined`

`a && b` returns one of its operands, not a new `boolean`. TypeScript trusts the declared types of
those operands, so if one is declared `boolean` but is missing at run time, the whole expression can
be `undefined` while the compiler still calls it `boolean`. Compare with `=== true` when the result
must really be a `boolean`.

A common case is Node's `process.stdout.isTTY`: it is typed as always present, but it is
`undefined` when output is piped or redirected.

```ts
declare const terminal: { isColor: boolean }; // the property is absent in some environments

function useColor(wanted: boolean): boolean {
  return wanted && terminal.isColor; // can return undefined
}

function useColorStrict(wanted: boolean): boolean {
  return wanted && terminal.isColor === true; // always true or false
}
```

**Check yourself**

<details>
<summary>What does <code>useColor(false)</code> return when <code>isColor</code> is absent?</summary>

`false`. `&&` stops at the first falsy operand and returns it.

</details>

<details>
<summary>Why is there no compile error in <code>useColor</code>?</summary>

The compiler checks the declared type, `boolean`, and cannot know the property is missing at run
time.

</details>

### `Pick` lists what stays, `Omit` lists what goes

`Pick<T, K>` builds a type from the properties you name. `Omit<T, K>` (built in since TypeScript
3.5) builds it from everything except the ones you name. They can give the same type today and
differ tomorrow: a property added to `T` joins the `Omit` result and stays out of the `Pick` one.

```ts
interface Order {
  id: string;
  total: number;
  internalNote: string;
}

type ByOmit = Omit<Order, 'internalNote'>; // id, total
type ByPick = Pick<Order, 'id' | 'total'>; // id, total
// Add `costPrice` to Order: ByOmit gains it, ByPick does not.
```

Use `Pick` where a new property must not be exposed until someone decides it should be, such as a
public request or response shape. Use `Omit` where the new type should follow the old one.

**Check yourself**

<details>
<summary>A property is added to the source type. Which of the two results gains it?</summary>

The one built with `Omit`.

</details>

### Extra properties are only checked on object literals

TypeScript rejects an unknown property in an object literal written where a type is expected. It
does not reject the same object once it has been stored in a variable, because a type with more
properties is still assignable to one with fewer.

```ts
interface Query {
  id: string;
}

declare function find(query: Query): void;

find({ id: '1', limit: 5 }); // error: 'limit' does not exist in type 'Query'

const wider = { id: '1', limit: 5 };
find(wider); // no error

find({ ...wider }); // no error either
```

Properties that arrive by spread are not checked, even inside a literal.

So a type that leaves a property out does not stop it arriving. Where that matters, check the
value while the program runs, for example with a strict schema.

**Check yourself**

<details>
<summary>Why does passing <code>wider</code> compile when the literal does not?</summary>

The extra-property check applies only to a fresh object literal. A variable is checked for
assignability, and it has every property that `Query` needs.

</details>

## Functions and `this`

### Arrow function class fields

In a class, a regular method uses `this` to mean "the object it was called on". Which object that
is gets decided when the method is **called**, not where it is written. Pass the method somewhere
as a callback and the receiver is lost:

```ts
class OrderService {
  readonly #logger = new Logger();

  handleError(error: unknown) {
    this.#logger.error('Order failed', error); // `this` is undefined when passed as a callback
  }

  load() {
    return fetchOrders().catch(this.handleError); // breaks at runtime
  }
}
```

An arrow function does not have its own `this`. It uses the `this` of the place where it was
**written**, which inside a class field is the instance:

```ts
class OrderService {
  readonly #logger = new Logger();

  handleError = (error: unknown) => {
    this.#logger.error('Order failed', error); // `this` is always the instance
  };

  load() {
    return fetchOrders().catch(this.handleError); // works
  }
}
```

- **Why use it:** a function that is handed over as a callback (to `.catch`, `.map`,
  `addEventListener`, `setTimeout`) can be passed by name, with no wrapper such as
  `error => this.handleError(error)` at every call site and no `.bind(this)`.
- **The cost:** a regular method is shared by every instance on the prototype. An arrow field is
  created again for each instance. For a service with a single instance that does not matter. For a
  class created thousands of times it adds up.
- **Not a method:** subclasses cannot override it with `super.handleError()`, and a spy on the
  prototype will not see it.
- **Field order:** field initializers run in the order they are written, but the arrow's body runs
  later, when it is called, so it can use fields declared below it.

**Check yourself**

<details>
<summary>Why does <code>promise.catch(this.handleError)</code> fail when <code>handleError</code> is a regular method?</summary>

`.catch` calls the function by itself, with no object in front of it, so `this` inside it is
`undefined` instead of the instance. Reading `this.#logger` then throws.

</details>

<details>
<summary>Where does an arrow function get its <code>this</code> from?</summary>

From the surrounding code where the arrow function is written. In a class field, that is the
instance being constructed.

</details>

<details>
<summary>Name two ways to keep <code>this</code> besides an arrow field.</summary>

Wrap the call at each use (`error => this.handleError(error)`), or bind it once
(`this.handleError = this.handleError.bind(this)` in the constructor).

</details>

<details>
<summary>When would you prefer a regular method?</summary>

When the class has many instances and per-instance functions cost memory, when a subclass needs to
override or call `super`, or when the method is never passed around as a callback.

</details>

## Regular expressions

### A string passed to `match` becomes a pattern

`String.prototype.match`, `matchAll` and `search` turn a string argument into a regular expression, so
`.`, `$`, `(` and `\` keep their pattern meanings. `includes`, `indexOf` and `split` read a string
literally.

```ts
const line = 'total (net): $5';

line.match('(net)')?.[0]; // 'net', because the parentheses made a group
line.includes('(net)'); // true
line.search('$5'); // -1: `$` means "end of input"
line.indexOf('$5'); // 13
```

Use `includes` or `indexOf` to look for text you did not write as a pattern, such as a line of code, a
path or user input.

**Check yourself**

<details>
<summary>What does <code>'abc'.search('.')</code> return?</summary>

<code>0</code>. The string becomes the pattern <code>/./</code>, which matches any character, so it
matches the first one.

</details>

### Skipping strings while matching comments

A regular expression reads text left to right and knows nothing about the language in it. A pattern for
`/* … */` comments also matches a `/*` inside a string, such as a file glob. Match both in one
alternation: whichever starts first consumes its whole text, so a `/*` inside a string is never seen as
the start of a comment. Then decide in the replacer what to do with each.

```ts
const stringOrComment = /'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\//g;

const blankComments = (css: string): string =>
  css.replace(stringOrComment, text => (text.startsWith('/*') ? ' '.repeat(text.length) : text));
```

Replacing a comment with the same number of spaces keeps every index, so a position found in the blanked
text is the same position in the original. This is enough for simple edits; for anything that depends on
nesting or grammar, use a parser.

Think about what a wrong match can reach before letting one span lines. With `[^'\n]`, a stray
apostrophe can only upset its own line. With `[^']`, it pairs with the next apostrophe anywhere in the
text and swallows everything between them.

**Check yourself**

<details>
<summary>Why are strings in the pattern when only comments are to be removed?</summary>

So that a string is consumed as a whole, and a `/*` inside it cannot start a match.

</details>

<details>
<summary>Why replace a comment with spaces rather than with nothing?</summary>

The length stays the same, so match positions still apply to the original text.

</details>

### Catastrophic backtracking

When a match fails, the engine goes back and tries every other way of matching the same text. If two
alternatives inside a repeated group can both match it, the number of ways doubles with each
occurrence. Here a `{…}` block can be taken whole or one character at a time, so a quoted string that
is never closed, followed by a couple of dozen blocks, can take about a minute:

```ts
const slow = /"(?:\{[\s\S]*?\}|[^"])*"/;
```

The fix is to leave only one way. A negative lookahead stops the single-character branch where a block
starts. JavaScript has no atomic groups, but a lookahead that captures, followed by a backreference,
acts as one: once matched, it is not retried with a longer block.

```ts
const fast = /"(?:(?=(\{[\s\S]*?\}))\1|(?!\{[\s\S]*?\})[^"])*"/;
```

**Check yourself**

<details>
<summary>Why does the slow pattern only hurt on input that does not match?</summary>

A successful match stops at the first way that works. A failure is only certain after every way has
been tried.

</details>

<details>
<summary>What does <code>(?=(x))\1</code> add over plain <code>(x)</code>?</summary>

The engine does not backtrack into a lookahead, so the captured text cannot be re-matched another way.

</details>

### Matching an empty block

A pattern for a delimited block often asks for one newline after the opening line and another before the
end marker. An empty block has only one newline between the two, and one character cannot match both:

```ts
const block = /^BEGIN\n[\s\S]*?\nEND$/m;

block.test('BEGIN\nEND'); // false
```

It can be worse than a missed match. If another `END` appears further down, the match runs on to it and
takes everything in between. Match the body as zero or more whole lines, each with its own newline:

```ts
const lineBlock = /^BEGIN\n(?:.*\n)*?END$/m;

lineBlock.test('BEGIN\nEND'); // true
```

**Check yourself**

<details>
<summary>What does <code>/^BEGIN\n[\s\S]*?\nEND$/m</code> match in <code>'BEGIN\nEND\nkeep\nEND'</code>?</summary>

The whole string. The first `END` cannot close the block, so the lazy body carries on to the second.

</details>

<details>
<summary>Why can <code>(?:.*\n)*?</code> match an empty body?</summary>

It may repeat zero times, and the newline belongs to each body line rather than to the end marker.

</details>

## Modules and paths

### Flattening a path into one key

When you join the parts of a path into a single string, such as a map key or a label, pick a separator
that no part can contain. Otherwise two different paths can give the same key, and nothing reports it:
their entries are merged or overwrite each other.

```ts
const hyphenKey = (parts: string[]) => parts.join('-');

hyphenKey(['home', 'office']); // 'home-office'
hyphenKey(['home-office']); // 'home-office', the same key

const slashKey = (parts: string[]) => parts.join('/');

slashKey(['home', 'office']); // 'home/office'
slashKey(['home-office']); // 'home-office'
```

- **The separator is only safe if the parts are checked.** Reject a part that contains it, where the
  value enters.
- **Display names can differ from keys.** A hyphenated name may still be wanted for a file name; keep
  it apart from the key you compare.

**Check yourself**

<details>
<summary>Why can <code>parts.join('-')</code> give two different paths the same key?</summary>

A part may itself contain a hyphen, so the string no longer shows where one part ends and the next
begins.

</details>

<details>
<summary>What makes <code>/</code> a safe separator here?</summary>

No part is allowed to contain it. The safety comes from that rule, not from the character.

</details>

### Two `export *` lines with the same name

A barrel file can re-export everything from several modules. If two of them export the same name,
TypeScript reports error TS2308 on the second `export *` line, even when nothing imports the name.

```ts
// order.ts and invoice.ts each export `format`
export * from './order';
export * from './invoice'; // error TS2308
```

Rename one of the two, or say which one wins with an explicit re-export:

```ts
export { format } from './order';
```

Plain JavaScript modules behave differently: the ambiguous name is left out of the barrel without an
error, and the failure appears only when something imports it by name.

**Check yourself**

<details>
<summary>Does TypeScript need an import of the clashing name to report it?</summary>

No. The error is on the barrel itself.

</details>

### Importing a JSON file across module systems

Node's ES modules load JSON only when the import says what it is, and give the content as the default
export:

```ts
import prices from './prices.json' with { type: 'json' };
```

The same source compiled to CommonJS can behave differently:

- **The attribute may be rejected.** TypeScript reports error TS2823 for `with` when `module` is
  `commonjs`.
- **The shape depends on the compiler.** Code that loads JSON with `require` gets the object itself.
  A `default` property exists only if an interop helper adds one.
- **So one source file read by both** has to be tested under both. Reading `default` alone can give
  `undefined` under one of them. A top-level JSON key named `default` also makes the two cases
  impossible to tell apart.

**Check yourself**

<details>
<summary>Why can a default import of JSON work in one tool and give <code>undefined</code> in another?</summary>

One loads it as an ES module, where the content is the default export. The other turns it into a
`require` with no interop helper, so there is no `default` property.

</details>

### Default imports of a CommonJS module

A CommonJS module that assigns a function to `module.exports` has no `default` property. A default
import of it works only if the compiler adds an interop helper, which TypeScript controls with
`esModuleInterop`.

```ts
// sum.js (CommonJS):  module.exports = (a, b) => a + b;
import sum from './sum';

sum(1, 2);
// without the helper it compiles to: require('./sum').default(1, 2), and `default` is undefined
```

- **The type check can pass and the code still fail**, because the types and the emitted code are
  produced separately.
- **Tools differ.** A project can be built by one compiler, tested by a second and loaded at run time
  by a third. Each may default the setting differently when the config leaves it out, so write it down.
- **Test the way it runs.** A test runner that loads files as ES modules supplies the default export
  itself, so it cannot show the failure.

**Check yourself**

<details>
<summary>Tests pass, but the built tool throws "cannot read properties of undefined" at a default
import. What would you check first?</summary>

Whether the module is CommonJS with no `default` export, and whether the compiler that produced the
failing code adds the interop helper. The test runner probably loads modules differently.

</details>

### A module declaration for a file that is not code

TypeScript does not know what an `import` of an image or another asset returns. A declaration tells
it:

```ts
declare module '*.svg' {
  const content: string;
  export default content;
}
```

- **It only supplies a type.** What the import really gives, the file's text, a URL or bytes, is
  decided by the bundler. A declaration that disagrees compiles and fails at run time.
- **It must be part of the compilation.** A `.d.ts` file counts only if `include` or `files` covers
  it, or something refers to it.
- **A library can pass it on** with `/// <reference path="./svg.d.ts" />` in its entry file, so each
  project that imports the library gets the type.

**Check yourself**

<details>
<summary>The type says <code>string</code>, but the test gets a <code>data:</code> URL. What is wrong?</summary>

Nothing in the type system. The test tool loads the file differently from the build, and the
declaration cannot check that.

</details>

## Linting

### A new `files` glob in ESLint flat config brings in a new file type

Flat config lints JavaScript files by default, and any other file type only when some entry's `files`
glob matches it. Adding an entry for `**/*.html` therefore makes ESLint start linting HTML files, and
each needs a parser that understands it. Without one, ESLint reads the file as JavaScript and reports
`Parsing error: Unexpected token <`.

```js
export default [
  {
    files: ['**/*.html'],
    languageOptions: { parser: htmlTemplateParser },
    rules: {}
  }
];
```

- **Set the parser with the glob:** an entry that works only because another config supplies the
  parser breaks in a folder that lacks that config.
- **Probe without creating a file:** `eslint --stdin --stdin-filename src/x.html` lints piped text as
  if it were that file.

**Check yourself**

<details>
<summary>Why can a shared rules entry for <code>**/*.html</code> pass in one package and fail to parse in another?</summary>

The first package also loads a config that sets an HTML parser for those files. The second does not,
so the file is parsed as JavaScript.

</details>

### Sharing ESLint flat config blocks through a function

A flat config is an array, so a shared config file can export a function that returns some of its
entries, and each consumer spreads the result into its own array. This keeps one copy of the rules
while each consumer passes what differs, such as a path.

```js
// shared.config.mjs
export function orderRules(folder = '') {
  return [{ files: [`${folder}**/*.ts`], rules: { eqeqeq: 'error' } }];
}

// packages/shop/eslint.config.mjs
import { orderRules } from '../../shared.config.mjs';

export default [...orderRules()];
```

- **Globs follow the config that is loaded:** `files` and `ignores` are resolved against the folder
  of the config file ESLint loaded, not the file that declares the entry. `**/*.ts` in the shared
  function means the consumer's files.
- **Pin an entry with `basePath`:** set it when a glob such as `packages/**` is written from the
  repository root, so it still matches when a package's own config spreads it (ESLint 9.30 or later).

**Check yourself**

<details>
<summary>A shared entry with <code>files: ['packages/**/*.ts']</code> matches nothing when a package lints itself. Why?</summary>

The glob is resolved against the package's folder, where there is no `packages` folder. Setting
`basePath` to the repository root fixes it.

</details>
