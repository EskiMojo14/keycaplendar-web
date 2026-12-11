# Type testing

Use type tests for meaningful compile-time contracts, such as inferred callback
values, rejected unsafe combinations and schema-specific function types. They
complement runtime tests: passing type tests does not establish runtime
behaviour.

Put these tests alongside the code they cover in `*.test-d.ts` files, or
`*.test-d.tsx` when JSX is needed. The Vitest `typecheck` project statically
analyses these files; it does not execute them. Import `test` and `expectTypeOf`
from `vite-plus/test`, and use `@ts-expect-error` for inputs that must be
rejected. Keep negative examples narrow so an unrelated error cannot make them
pass accidentally.

For example:

```ts
import { expectTypeOf, test } from "vite-plus/test";

import { promiseAllKeyed } from "#/utils";

test("preserves the types of keyed results", () => {
  const result = promiseAllKeyed({ name: Promise.resolve("Cherry"), count: 2 });
  expectTypeOf(result).toEqualTypeOf<Promise<{ name: string; count: number }>>();
});
```

Run all type tests with `vp test --project=typecheck`, or supply a file path to
that command to select a test. They also run as part of `vp test`. The regular
`vp check` type-checks project files as well.
