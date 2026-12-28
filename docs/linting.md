# Linting conventions

Vite+ configures Oxlint in [`vite.config.ts`](../vite.config.ts). Run `vp lint`
for lint rules and `vp check` for formatting, linting, and type checking.

## Import restrictions

The built-in `no-duplicate-imports` rule rejects duplicate imports from the same
module. A separate type-only import alongside a runtime import is allowed.

The built-in `no-restricted-imports` rule enforces these source boundaries:

- Import Supabase types from `#types/supabase`, never directly from
  `supabase.gen` (including relative paths and explicit extensions). Only
  `types/supabase.ts` may import or re-export the generated module, so clients
  retain its PostgREST version metadata. `FunctionReturn<"function_name">`
  gives a database function's complete return type; use `[number]` for an item
  from an array return. `FunctionArgs<"function_name">` gives its argument
  type. For other schemas, use
  `FunctionReturn<{ schema: "graphql_public" }, "graphql">` or the equivalent
  `FunctionArgs` form.
- Import Redux hooks from `#/shared/store/hooks`, not directly from
  `react-redux`, including in tests and Storybook stories. The shared hooks
  module is exempt because it defines those typed wrappers. Tests and stories
  using a different state or store shape may use direct Redux hooks with a
  local `no-restricted-imports` suppression explaining the incompatible shape.
- Do not import a route's `Route` object from another route module. Use
  `getRouteApi` for route-specific APIs. Type-only imports are allowed.
- Browser tests use the shared browser setup and `page.render()`; browser and
  end-to-end tests must not import `vitest-browser-react` or `createRoot` from
  `react-dom/client` directly.

Test and Storybook files are exempt from the route import restriction, but must
still use the Supabase wrapper and typed Redux hooks for the application store.
The browser-test setup itself may import `vitest-browser-react`.

## Test spies

Declare every Vitest spy with an explicit resource-management `using`
declaration so it is restored automatically at the end of its scope:

```ts
using warn = vi.spyOn(console, "warn").mockImplementation(() => {});
```

Do not restore spies through `onTestFinished`, `try`/`finally`, or manual
`mockRestore()` calls. For calls made inside the module under test, spy on the
underlying dependency boundary rather than mocking the module itself. For
example, observe `WebHaptics.prototype.trigger` instead of mocking the shared
haptics module.

## Project-specific rules

Each custom Oxlint rule has its own implementation and focused rule tests under
[`lint/rules/`](../lint/rules/). Run those tests with `vp test lint/rules`.
Use `#lint/*` instead of parent-relative imports when importing lint modules.
The JavaScript rules are included in TypeScript's `checkJs` project and use
JSDoc types from Vite+'s bundled Oxlint API.
A rule that takes options validates them with `meta.schema`, and
[`lint/project-plugin.d.ts`](../lint/project-plugin.d.ts) adds the same shape to
Oxlint's `DummyRuleMap`, so `lint.rules` in `vite.config.ts` is type checked.

- Static Node.js imports use namespaces, such as `import * as fs from "node:fs"`.
  This also applies to type-only imports; side-effect imports are allowed.
- Runtime source reads environment variables through the validated exports in
  `src/shared/lib/env.ts`. Direct `process.env` and `import.meta.env` access is
  permitted only in that module.
- Application-authored JSX text and literal `alt`, `aria-label`, `placeholder`,
  and `title` values belong in nearby copy modules. This is a warning so
  existing text can be moved deliberately. Tests, stories, copy modules, empty
  alt text, icon names in `MdSymbol`, and `aria-hidden` text are excluded.
- Browser and end-to-end tests assert user-visible behavior rather than
  `toHaveClass` or `toHaveStyle`.
- A function that adds more than one event listener uses `radEventListeners`
  from `rad-event-listeners` instead of separate `addEventListener` calls. When
  listeners span several targets, share one `AbortController` by passing
  `{ signal }` as the third argument. Calls in separate nested functions are
  counted separately, and tests and stories are excluded. If TypeScript has no
  `on*` property for an event, add an optional shim to
  [`types/non-baseline.d.ts`](../types/non-baseline.d.ts) so the event type can
  be inferred.
- Destructuring a `Promise.all` result by position, as in
  `const [a, b] = await Promise.all([...])`, warns in favour of
  `promiseAllKeyed` from `#/utils`, which names each result. Disable the
  warning where result order matters. Calls whose results are ignored or follow
  a mapped array are not reported.
- Promises come from an existing promise API, such as `events.once`, or from
  `Promise.withResolvers()`, rather than a `Promise` constructor with an
  executor function. The constructor remains for one-line adapters: a function
  passed by reference, such as `new Promise(requestAnimationFrame)`, or an
  arrow function whose body is a single expression. Its `preferDelay` option,
  enabled for tests, stories, and E2E and test support code in
  [`vite.config.ts`](../vite.config.ts), reports a `Promise` around
  `setTimeout` and recommends `delay` from `msw`. Production code keeps the
  one-line adapter, because `msw` is a development dependency. The rule cannot tell when an existing promise API would fit, so
  reviews still check for one.
- Numbers, dates, lists, and sorted text use the shared `Intl` instances in
  [`src/shared/lib/intl/`](../src/shared/lib/intl/) rather than new
  `NumberFormat`, `DateTimeFormat`, `ListFormat`, or `Collator` instances, or
  `toLocaleString`, its date and time variants, or `localeCompare`. Tests,
  stories, and the date and time pickers are excluded. Suppress the rule, with
  a reason, where the options are only known at runtime or a format has a
  single unusual use.
  See [Formatting values](production-copy.md#formatting-values).
- Local JavaScript and TypeScript imports omit file extensions and import
  directories instead of their `index` modules. The custom rule autofixes
  import, re-export, and dynamic-import specifiers. The JavaScript Oxlint plugin
  modules under `lint/` are excluded because native Node ESM requires explicit
  file extensions and does not resolve directory imports. The workspace asks
  VS Code to prefer non-relative aliases and minimal import endings in
  [`.vscode/settings.json`](../.vscode/settings.json); the lint rule remains the
  source of truth if TypeScript still emits a suffix. Here, “non-relative”
  means configured project aliases, not filesystem-absolute paths.
