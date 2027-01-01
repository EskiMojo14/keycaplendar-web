# Browser testing

The Vitest browser project tests isolated UI behaviour in a real browser. For
behaviour requiring the real application and browser together, such as route
navigation, browser history or server rendering, use
[end-to-end tests](e2e-testing.md).

## Rendering and imports

The browser project loads `test/browser/setup.ts` for shared CSS and
`vitest-browser-react` initialisation. Use awaited `page.render` calls and the
returned `rerender` helper, not direct renderer imports or manual React roots.
Cleanup runs before the next test, including custom containers appended directly
to `document.body`, so the rendered UI remains available for inspection after a
test. MSW handlers are also reset before the next test, after renderer cleanup,
so pending work can still use the current test's handlers.
The shared MSW setup uses quiet mode to omit routine request and response dumps
and lifecycle banners in tests, Storybook, and development. Unhandled-request
warnings and handler errors remain enabled.

The browser setup loads the application's Material Symbols stylesheet and waits
for the icon font before tests run. Tests therefore require access to Google
Fonts; a failed font or stylesheet load fails setup rather than using fallback
text that can overlap controls.

Use `page.renderWithProviders` when a component needs application contexts. It
creates an isolated Redux store, query client and memory router, supplies the
confirmation flow and writable in-memory preferences, and returns the store,
client, router and history alongside the usual render result. Pass `store`,
`preloadedState`, `queryClient`, `history`, `historyOpts`, or `router` when a
test needs control over those dependencies. A supplied router must already use
the supplied dependencies. Set `preferences: false` to supply preference
providers yourself, or pass initial preference values and
`syncPreferencesToDocument: true` when the document attributes matter.
Use `page.render` for tests that do not need these providers or that exercise
the providers themselves.

Components reading an active route context also need a matched route.
`createRouteContextWrapper` from `test/browser/route-context.tsx` supplies a
minimal loaded root route with an injected account. Pass its `Wrapper` to
`page.renderWithProviders`; use its `history` when checking a link destination.

Import the runner from `vite-plus/test` and locators and user events from
`vite-plus/test/browser`. Preserve real browser interaction assertions.

For server-function requests, use `mockServerFn` from `test/browser/msw`
with MSW's `network.use`. It decodes the request and serializes responses in
TanStack Start's format; the callback receives the typed input and may throw to
simulate a failed request. These handlers do not intercept server-side calls.
Use the [E2E helper](e2e-testing.md#server-function-requests) for Playwright.

## Shared data fixtures

Tests and stories can import `katLich` and `wsMizu` from
`#test/common/fixtures/keysets`. Both use the query-inferred `Keyset` type from
`src/shared/lib/keysets/index.ts`, including embedded designers: eskimojo for KAT Lich
and Rensuya for WS Mizu. They are based on the local seeds, including their legacy
identifiers and `thumbs` image URLs. Timestamps are fixed for deterministic
examples rather than copied from a particular database reset. Local thumbnail
copies are available alongside the fixtures for offline stories.

Treat the shared fixture as read-only. Use a spread for scenario-specific
overrides, and replace arrays rather than mutating the fixture's arrays:

```ts
import { katLich } from "#test/common/fixtures/keysets";

const withoutSalesGraph = { ...katLich, sales_graph: null };
```

## Spies and cleanup

Strongly prefer explicit resource management with `using` or `await using` for
test cleanup, creating reusable disposable wrappers when useful. If that is
not possible, use `onTestFinished`; reserve `try`/`finally` for a last resort.

Declare every Vitest spy with an explicit resource-management `using`
declaration. Follow [Linting conventions](linting.md#test-spies) for restoration
and dependency-boundary examples.

For controlled timers, `using timers = useFakeTimers()` from
`#test/common/fake-timers` restores real timers when the scope exits, including
on failure. Its timer methods have the same names as Vitest's; pass Vitest
fake-timer options when only specific APIs should be replaced. Do not nest
fake-timer scopes.

For pending void-valued work, `using gate = createDisposablePromise()` from
`#test/common/disposable-promise` provides a promise and its resolvers, and
resolves it on scope exit so waiting work is released even after a failure.

## Timing

A test must not depend on how quickly something loads or renders. When one fails
only sometimes, add a delay before the failing step to find the race, then remove
the cause rather than raising a timeout.

Story lookups such as `findByRole` and `waitFor` wait up to five seconds, set in
`.storybook/preview.tsx`, to allow for slow mocked responses in CI.

- **Held responses:** apply a mock's change, such as deleting a record, after the
  promise that holds its response. Otherwise a refetch by another request sees the
  change while the first still looks pending.
- **Failures while holding a response:** release it on scope exit, as
  `createDisposablePromise` does. Disabling the network mock waits for held
  requests, so one left pending also times out the shared `afterAll` hook.
- **Lazily loaded content:** in stories that open it, import the module the
  component loads on demand. Otherwise the first story to open it has to load it
  before its lookup times out.
- **Content prepared while hidden:** wait for it to load before opening it in a
  story, as Explore's filter stories do. Storybook wraps clicks in a synchronous
  `act`, after which React may never retry content that was still suspended, so
  it stays on its loading state however long the lookup waits. The application
  isn't affected.
- **Requests in sequence:** stories don't run route loaders, so nothing is
  preloaded. A story's first lookup has to outlast every request the component
  makes in turn, so several slow responses can exceed its timeout.
  Load independent queries together with `useSuspenseQueries`. When the rest
  depend on a query the story isn't about, such as the statistics year bounds,
  add its result to the story's query client with `setQueryData`.

## Story accessibility checks

Story tests also run axe through `addonA11y()`, registered in
`.storybook/preview.tsx`; listing the addon in `.storybook/main.ts` alone doesn't
run its checks. Violations are warnings by default, and fail the run for stories
with `parameters: { a11y: { test: "error" } }`. The preview loads the icon font
before each story, because axe otherwise reads icon names as visible text.

While Storybook is running, `vpx storybook tools test run` uses its test process.
After changing Storybook's configuration or dependencies, restart Storybook if
runs fail with `Failed to import test file` or time out connecting to the browser.

## Assertions

Test user-visible behaviour and accessibility, not styling. Do not assert
computed styles, CSS classes or style values; verify visual appearance through
visual review instead. Temporary probe tests may inspect styling for one-off
checks, but must be deleted afterwards and must not remain in the test suite.
