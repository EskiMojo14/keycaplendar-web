# Linting conventions

Vite+ configures Oxlint in [`vite.config.ts`](../vite.config.ts). Run `vp lint`
for lint rules and `vp check` for formatting, linting, and type checking.

## Import restrictions

The built-in `no-restricted-imports` rule enforces these source boundaries:

- Import Redux hooks from `#/shared/store/hooks`, not directly from
  `react-redux`. The shared hooks module is exempt because it defines those
  typed wrappers.
- Do not import a route's `Route` object from another route module. Use
  `getRouteApi` for route-specific APIs. Type-only imports are allowed.
- Browser tests use the shared browser setup and `page.render()`; browser and
  end-to-end tests must not import `vitest-browser-react` or `createRoot` from
  `react-dom/client` directly.

Test and Storybook files are exempt from the application import restrictions.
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
- Local JavaScript and TypeScript imports omit file extensions and import
  directories instead of their `index` modules. The custom rule autofixes
  import, re-export, and dynamic-import specifiers. The JavaScript Oxlint plugin
  modules under `lint/` are excluded because native Node ESM requires explicit
  file extensions and does not resolve directory imports. The workspace asks
  VS Code to prefer non-relative aliases and minimal import endings in
  [`.vscode/settings.json`](../.vscode/settings.json); the lint rule remains the
  source of truth if TypeScript still emits a suffix. Here, “non-relative”
  means configured project aliases, not filesystem-absolute paths.
