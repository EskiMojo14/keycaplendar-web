# End-to-end testing

Playwright Test exercises the production build through a real browser and the
preview server. It complements the Vitest browser project, which focuses on
individual UI and component behavior.
Exercise application behaviour through the UI rather than calling server
functions directly. Use an integration test for behaviour that cannot be
exercised through the UI.

For object-model tests with static HTML fixtures, fulfil the page's document
request with the fixture before navigating. Do not load the application and
then replace its HTML with `page.setContent`: application hydration and pending
work can overwrite the fixture.

## Setup and run

Install Chromium once and start the E2E Supabase stack before running the E2E
suite:

```bash
pnpm exec playwright install chromium
vp run test:e2e:supabase
vp run test:e2e
```

E2E tests use their own local Supabase stack, named `e2e`, so they never touch
the development stack's data, and the development stack can be reset or
filled with [production data](production-data.md) while tests run. The
project uses the Supabase CLI's experimental managed stacks, enabled under
`experimental.stack` in `supabase/config.jsonc`, which can run several named
stacks from one config.

`e2e/start-supabase.ts` starts the stack on its own ports, from 25320 up. They
are below the ephemeral port ranges of Linux and macOS, so an outgoing
connection cannot already hold one when the stack starts. It leaves out
services the tests do not use, and starts every service at once so tests do
not wait for a cold start. It applies the migrations without seeds. The stack
keeps its ports and data between runs.

The Supabase CLI ties each stack to the Git branch it was started on, and
finds a stack by name only on that branch. `resolveLocalStack` in
`e2e/fixtures/local-supabase.ts` finds this project's stack by name on any
branch and returns its ID, so one `e2e` stack serves every branch. If several
stacks share a name, from before this lookup, it lists their IDs to destroy
with `pnpm exec supabase stack destroy --stack <id>`. To stop the stack from
another branch, pass its ID prefix from `pnpm exec supabase stack list`:
`pnpm exec supabase stop --stack <id>`. Every helper in `e2e/` reads
the stack's connection values from `getE2eSupabase()`, except
`supabase:promote-local-admin`, which promotes a development account.

The E2E stack starts empty, so a test seeds the data it needs. Tests run in
parallel against the same stack, which keeps data between runs, so a test that
needs sets, such as searching for results or scrolling a long list, seeds its
own uniquely named keysets and filters to them. So does a test that needs a set
to be absent.

`seedOwnKeyset` seeds one set under a profile of its own and removes both after
the test; `seedKeysets` seeds several at once. `seedKeysets` adds any
designers, profiles, manufacturers, and materials its sets use that the
database lacks, and leaves them, since concurrent tests may share them.
`seedListings` inserts listings with their regions, adding missing regions in the
same way. `testDesigners` names a designer for sets whose designer a test does not
check. E2E tests do not use the keyset fixtures in
`test/common/fixtures/keysets.ts`: they copy real catalogue sets for stories
and browser tests, which the database may not hold.

Playwright's global setup adds a local test admin: a banned placeholder that
cannot sign in. Disposable test admins can then be removed without bypassing
last-admin protection. The admin user list hides it locally, but it still
counts for the last-admin safeguard. It stays after the run, so concurrent runs
sharing the stack never remove it from under each other. It is only ever added
to the E2E stack.

Admin tests use a parameterised PostgreSQL connection to the verified local
database for role setup and cleanup; role assignment is not exposed as an
application API. Extend an authenticated test with `databaseFixtures` and then
`adminFixtures` to grant its disposable user the admin role; `adminRole.revoke()`
removes it early when testing revocation, and the fixture cleans it up afterward.
Use `supabaseFixtures` for ordinary setup, cleanup and assertions on tables
exposed through the Data API. Use `supabaseAdmin` for test data that must bypass
RLS, and `supabase` when the test needs to exercise the publishable client's
permissions or RLS policies. Prefer the SDK's typed table operations for
straightforward reads and writes; this keeps the test focused on the same API
surface the application uses.
`databaseFixtures` also supplies `localDatabase` for other tests that need a
direct local PostgreSQL connection. For additional connections, use
`await using client = await makeDbClient()` from `#e2e/fixtures`. Register
transaction cleanup in a local `AsyncDisposableStack` declared after the
clients, so it runs before they close. Release locks before awaiting queries
that depend on them.

Use a direct PostgreSQL connection for database-specific work that the Data API
does not express clearly, such as private-schema tables, explicit transactions,
concurrency and lock behavior, or PostgreSQL system catalog inspection.
`seedKeysets` uses SQL for its atomic multi-table fixture inserts.

The shared database clients expose a tagged `sql` method for all queries,
including transaction statements. It uses `sql-template-strings` to pass
interpolated values as PostgreSQL parameters; use them for values, not SQL
identifiers or keywords. Never construct SQL from untrusted text.

```ts
await localDatabase.sql`DELETE FROM auth.users WHERE id = ${userId}`;
```

Extend a test with `supabaseFixtures` for test-scoped `supabase` and
`supabaseAdmin` SDK clients. The former starts signed out and uses the
publishable key; the latter uses the service role and bypasses RLS. Both use
the verified local instance, without session persistence or automatic token
refresh. Tests remain responsible for cleaning up records they create.

For ordinary public-table test data, use the SDK and register cleanup before
inserting:

```ts
import { randomUUID } from "node:crypto";

import { supabaseFixtures, test as base } from "#e2e/fixtures";

const test = base.extend(supabaseFixtures);

test("uses a public profile fixture", async ({ supabaseAdmin, testStack }) => {
  const name = `Temporary ${randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", name).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name }).throwOnError();
});
```

Strongly prefer `using` or `await using` for test cleanup, including reusable
disposable wrappers when useful. When that is not possible, register
test-specific cleanup with `testStack.defer`. The stack also supports `adopt`
and `use`; it disposes resources after the test in reverse registration order,
including when the test fails. For uniquely named test data, register cleanup
before operations that may partially create it; never register deletion of
pre-existing data. Order dependent cleanup so child records are removed before
their parents. Cleanup errors fail the test. Use `try`/`finally` only as a last
resort.

The E2E command builds the app with local Supabase settings, logging only
build warnings and errors, then the Playwright
configuration starts the preview on `127.0.0.1:3002`, configured
with the local Supabase URL, publishable key, and service role key as
`SUPABASE_SECRET_KEY`, so it does not depend on `.env.local`. The development
server can remain on port 3001; free port 3002 before testing because the suite
never reuses a server that could point at a hosted project. Restart local
Supabase after updating its redirect allowlist. CI runs E2E alongside the
other tests, split by test file into three parallel shard jobs. Each shard
starts its own local Supabase, without the services the suite doesn't use,
such as Realtime, Studio and analytics, to limit registry pulls. A failed
start is retried once after a clean stop. Each shard then runs
`vp run test:e2e --shard=<n>/3`,
uploading its failure traces as a separately numbered artifact. The required
`End-to-end tests` check passes only when every shard passes. A separate job
runs the [cross-browser tests](#cross-browser-tests) alongside the shards.
Jobs that install the same browsers share a Playwright cache key; each still
installs the required system dependencies on its own runner.
The E2E server disables TanStack Devtools console forwarding to avoid feedback
loops between concurrently open test tabs; server errors remain in its output.
It also disables the application's development MSW interception using
`VITE_E2E=true`, so Playwright can intercept browser requests itself.

Every test serves `test/common/fixtures/kat-lich.png` in place of images from
non-local hosts, such as seeded keyset images. Navigation waits for the page's
load event, so a slow third-party image host would otherwise time out tests.
Routes a test registers itself, on the page or through `network`, take
precedence.

The load event does not mean React has hydrated the page, and under load
hydration can finish well after it. Before hydration, buttons have no handlers
and links load their destination as a new document, which the server renders
out of reach of `network` mocks. The application marks its root element with
`data-hydrated` once hydrated, and `page.goto()` and `page.reload()` wait for it
on every page in the test's browser context when the page ends on the
application's origin. Pages from another `browser.newContext()` do not wait;
call `waitForHydration(page)` from `#e2e/fixtures` after loading them, and after
anything else that loads a new document, such as a native form submission.
`signInWithLocalEmail` already does. Disable the wait for documents the
application never hydrates, such as static fixtures, with
`test.use({ waitForHydration: false })`.

Key presses after `focus()` and direct DOM changes do not wait for actionable
state. Navigation moves focus once the new page opens, so before focusing a
control that is on both pages, such as a FAB, wait for the new page to take
focus: Search focuses its search box, and other pages their heading. Before
pressing keys on a control that starts disabled, such as a saved-set toggle,
assert `toBeEnabled()`. Do not insert or change nodes in server-rendered markup:
a Suspense boundary may hydrate later, such as when a click reaches it, and the
mismatch makes React replace its content. Seed the data the scenario needs
instead.

Tests can request the `network` fixture from `test` or `createTest` to register
MSW handlers with `network.use()`. It uses the official `@msw/playwright`
integration and passes unhandled requests through; handlers and interception
are scoped to the test's browser context. Tests that do not request the fixture
continue to use the real local services.

```ts
import { http, HttpResponse } from "msw";

import { test } from "#e2e/fixtures";

test("handles a service failure", async ({ network, page }) => {
  network.use(
    http.get("https://example.test/api/items", () =>
      HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
    ),
  );
  await page.goto("/");
});
```

Match only the request under test, especially when failing the first request or
counting them. Pages load optional data once idle, and several features read the
same table, so a path such as `*/rest/v1/materials` also matches Explore's filter
options. Check the request's search parameters or body, and pass the others
through:

```ts
http.get("*/rest/v1/materials", ({ request }) => {
  const select = new URL(request.url).searchParams.get("select");
  if (!select?.includes("keysets(count)")) return passthrough();
  return HttpResponse.json({ message: "Unavailable" }, { status: 500 });
});
```

### Server-function requests

Use `mockServerFn` from `e2e/fixtures/msw` with a typed entry from the generated
`e2e/fixtures/server-fns.gen.ts` registry. Playwright does not compile server
functions, so importing a server function directly does not provide its client
URL. The callback receives the decoded input and can return a result or throw;
these handlers intercept browser requests, not server-side calls. Multipart
requests need a custom handler.

The production build discovers exported server functions from TanStack's
provider output. The `pretest:e2e` script builds before `vp run test:e2e`
runs Playwright. Pass Playwright arguments without a `--` separator, such as
`vp run test:e2e src/routes/sign-in.e2e.test.ts`, because `vp run` forwards a
literal `--`. When running Playwright directly, run `vpx ./e2e/build.ts` first. Regenerate after changing
server functions or upgrading TanStack Start. This integration relies on
compiler output rather than a public TanStack manifest API.

```ts
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

network.use(
  mockServerFn(serverFns["src/shared/lib/preferences.ts"].getThemePreference, () => "dark"),
);
```

Authenticated tests create a unique local Auth user, establish a session with
the Supabase SDK, and delete that user afterward. They exercise session and
navigation behavior. The GitHub sign-in tests register
`testStack.use(await localOAuth(page, email))`, which until disposed checks the actual authorization request and uses a local email PKCE flow with
the same challenge to exercise the callback and code exchange without
contacting GitHub. It depends on Auth's internal OTP and verification
endpoints, so keep it to the sign-in tests. GitHub's authorization screen and
provider integration are not tested.

Tests that need to sign in through the UI partway through, such as to switch
accounts, use `signInWithLocalEmail(page, email)`, which signs in with an
emailed code and waits for the home page. Email sign-in tests read the link
and code from Mailpit with `localMailbox(page, email)`. Both are in
`e2e/fixtures/local-sign-in.ts`. Declare a mailbox with `await using` so the
user's messages are deleted afterwards; `receive()` waits for one email,
parses it, and deletes it.

Extend `test` or a `createTest` instance with `authenticationFixtures` for tests that
need a signed-in user. It automatically sets up a new session for each test.
Use `testUserFixtures` when a test needs a disposable user but must start
signed out. Keep using the original `createTest` instance for other signed-out
scenarios.

```ts
import { authenticationFixtures, createTest, expect } from "#e2e/fixtures";

import { MySetsPage } from "./$tab.e2e.model";

const test = createTest({ mySetsPage: MySetsPage }).extend(authenticationFixtures);

test("opens My Sets", async ({ mySetsPage, page }) => {
  await mySetsPage.goto();
  await expect(page).toHaveURL((url) => mySetsPage.matchesUrl(url));
});
```

## Organize tests

Place each `*.e2e.test.ts` file beside the route or feature it covers. The
Playwright configuration finds these files throughout the repository and keeps
them separate from Vitest's `*.browser.test.*` and `*.node.test.ts` suites.

Match the route file's stem in both sidecars: `{-$tab}.tsx` has
`{-$tab}.e2e.test.ts` and `{-$tab}.e2e.model.ts`.
Put the route's page object in its matching `*.e2e.model.ts` file. Extend
`PageObjectModel` from `e2e/fixtures/base.ts` to share navigation and title
assertions. Import `test` from `#e2e/fixtures` when no page models are needed.
Register page objects as named fixtures with `createTest` from
`e2e/fixtures/test.ts`:

```ts
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import { ExplorePage } from "./{-$tab}.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});

test("opens the Live view", async ({ explorePage, navigationBar, appBar }) => {
  await explorePage.goto();
  await expect(navigationBar.getLink("Explore")).toBeVisible();
  await expect(appBar.title).toHaveText("KeycapLendar");
  await explorePage.getTab("live").select();
});
```

Keep page-specific locators and actions in the model; keep scenarios and
user-facing assertions in the test. Add shared fixtures and helpers under
`e2e/fixtures/` and `e2e/helpers/` when the suite needs them. Tests run against
Chromium using the project's desktop viewport, and those tagged for it also run
in Firefox and WebKit.

## Cross-browser tests

Tests tagged `@cross-browser` also run in Firefox and WebKit, to catch layout
and interaction problems specific to those browsers. Install the browsers once,
then run them with the E2E stack started:

```bash
pnpm exec playwright install firefox webkit
vp run test:e2e:cross-browser
```

`vp run test:e2e` runs every test, tagged or not, in Chromium only.

Tag a test when it covers a main journey, or relies on something browsers
implement differently, such as intrinsic sizing, popovers and dialogs, focus,
scroll restoration, or date input. Leave tests of application logic, data, and
server responses untagged, as they don't vary by browser. Keep the set small,
and prefer tagging an existing test to writing another:

```ts
test("opens the filters sheet", { tag: "@cross-browser" }, async ({ explorePage }) => {
  await explorePage.goto();
});
```

A problem that leaves the page working, such as a gap in a card, needs an
assertion about layout: compare the bounding boxes of the elements involved.

Tagged tests have to work in every browser:

- Safari doesn't focus a button when it is clicked. To check that focus returns
  to the button that opened a dialog, open it with `press("Enter")`.
- Chrome DevTools Protocol sessions, such as the one behind a detail page's
  `swipe()`, only work in Chromium.

The `Cross-browser end-to-end tests` CI job isn't a required check, so look at
its result even when a pull request can merge. Playwright's WebKit is close to
Safari but not identical, so it doesn't replace checking on a real device.

## Write tests with object models

Every route or shared component that an E2E test interacts with should have an
object model. Before writing a test, look for an existing `*.e2e.model.ts`
beside the route or component, and extend it rather than writing locators in
the test. Add a model when one does not exist yet.

Use these rules when writing or reviewing a test:

- **No ad hoc UI locators in tests.** If a test calls `page.getByRole`,
  `page.getByText` or `page.locator` for application UI, move that locator to
  the owning model. Locators that are not part of the UI, such as
  `meta[name="robots"]`, or that only exist to work around a one-off
  implementation detail, may stay in the test with a comment.
- **Derive accessible names from copy.** Import the route's or component's copy
  module and build names from it, such as `copy.searchLabel` or
  `copy.deleteLabel(name)`, so copy changes update the model rather than every
  test. Test data, such as the name of a seeded record, stays in the test.
- **Expose fixed elements as properties** (`search`, `createButton`,
  `noResults`) and **parameterised elements as `getX()` methods**
  (`getEditButton(name)`, `getRoleFilter(role)`). Accept the application's own
  types, such as `Role` or `SortBy`, rather than display labels.
- **Scope related controls together.** Give a dialog or other region an object
  with a `root` locator and its controls, such as `dialog.name`,
  `dialog.submit` and `dialog.cancel`, so its controls cannot match another
  dialog's buttons. Assert visibility against `dialog.root`.
- **Name actions after user intent** and compose several steps, such as
  `openCreateDialog()`, `deleteItem(name)` or `sortUsersBy("name")`. An action
  may wait for the state the next step needs, but scenario outcomes belong to
  the test as `expect` assertions.
- **Navigate through models.** Use `model.goto()` for direct navigation,
  `tab.select()` for tabbed navigation, and model links such as
  `managePage.dataLink`. When the test expects a redirect, call
  `goto({ expectTitle: false })` and assert the destination URL in the test.
- **Share a base for families of pages.** When several routes have the same
  structure, put the common model in the layout route's model and subclass it
  per route. `DataListPage` does this for the Data management sections.
- **Use component models for shared UI.** Snackbars, the navigation bar, the
  app bar and the Manage back button have models; register them as fixtures
  instead of locating their contents in the page model or test.

Model fields are initialised before a subclass constructor body runs. When a
base model's locators depend on subclass values, pass those values to the base
constructor, as `DataListPage` does, or define the dependent locators as
getters, as `TabObjectModel` does.

When a test iterates over several pages with the same model contract, list the
model classes in the test and construct each one with the test's `page`:

```ts
for (const { title, Model } of sections) {
  await test.step(title, async () => {
    const dataPage = new Model(page);
    await dataPage.tab.select();
    await expect(dataPage.emptyTitle).toBeVisible();
  });
}
```

## Shared object models

The model hierarchy in `e2e/fixtures/base.ts` provides:

- `ObjectModel`: the internal owner of the Playwright page.
- `ComponentObjectModel`: shared `main` and `documentElement` locators.
- `PageObjectModel`: a page URL and title, `goto(options)` with a title
  assertion, and pathname matching through `matchesUrl`. Pass
  `expectTitle: false` to `goto` when the page is expected to redirect.
- `TabObjectModel`: a parent with a `tabs` locator, a tab name and URL, and
  `select()` which verifies navigation, selection, and visible panel content.
  Tab locators are getters so subclass names are initialized before lookup.

`TabObjectModel` defaults to ARIA tabs and named tab panels. Route-specific
tab models can override its locators and `expectSelected()` for other semantics.
The Explore view uses native navigation links: `explorePage.getTab("live")`
constructs a tab model whose `select()` verifies the URL, `aria-current="page"`,
and visible main content. Calendar accepts both `/` and `/calendar`.
`NavigationBar` scopes links to the unnamed application navigation;
`ExplorePage.tabs` scopes tab links to the named Explore navigation. `AppBar.title`
is a heading locator: use `toHaveText` so Playwright waits for visible title
updates rather than comparing a locator or a stale text snapshot.
Component models live beside the components in `*.e2e.model.ts` files.
The account button looks the same to assistive technology in every account
state, so check `AppBar.signIn` or `AppBar.signOut` with `toBeAttached()` to tell
whether the user is signed in without opening the menu.
`PreferencesDialog` exposes its preference controls and opens the dialog from
the account menu after hydration; use it for preference scenarios rather than repeating locators.

`Snackbar` scopes `getMessage(text)` to the visible notification surface, excluding
the separate live announcement. Use `getAction(name)` for action buttons such as
Retry, `dismissButton` for keyboard or pointer dismissal and `surface` to assert
that the notification has closed.

The Manage area has `ManagePage`, the `ManageBack` component model and
`UsersPage`. Data management sections extend `DataManagementPage` from
`manage/data/route.e2e.model.ts`, which provides the section tabs, search,
pagination and no-results state. Sections listing named items extend
`DataListPage`, which adds creation, editing, deletion and per-item lookups;
each section supplies its dialogs with any extra fields. Colours has two kinds
of item, so `ColoursPage` extends `DataManagementPage` directly.

Register multiple models in one `createTest` map when a scenario spans pages or components;
each fixture is constructed with the same test-scoped Playwright page.

On failure, Playwright retains a trace under `test-results/` for debugging.
CI uploads that directory as the `e2e-test-results` artifact for seven days.
The shared `expect` also provides `await expect(context).toHaveCookie(name,
value)` and `.not.toHaveCookie(name)`; both retry until the assertion passes.
