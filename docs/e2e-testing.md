# End-to-end testing

Playwright Test exercises the application through a real browser and the
development server. It complements the Vitest browser project, which focuses on
individual UI and component behavior.

## Setup and run

Install Chromium once on a development machine, then run the E2E suite:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

The Playwright configuration starts the app on `127.0.0.1:3000` and uses an
existing local server when available. CI installs Chromium and runs
`vp run test:e2e`.

## Organize tests

Place each `*.e2e.test.ts` file beside the route or feature it covers. The
Playwright configuration finds these files throughout the repository and keeps
them separate from Vitest's `*.browser.test.*` and `*.node.test.ts` suites.

Put the route's page object in a matching `*.e2e.model.ts` file. Extend
`PageObjectModel` from `e2e/fixtures/base.ts` to share navigation and title
assertions. Register page objects as named fixtures with `createTest` from
`e2e/fixtures/test.ts`:

```ts
import { createTest, expect } from "#e2e/fixtures";

import { ExplorePage, LivePage } from "./index.e2e.model";

const test = createTest({ explorePage: ExplorePage, livePage: LivePage });

test("opens the Live view", async ({ page, explorePage, livePage }) => {
  await explorePage.goto();
  await expect(explorePage.exploreLink).toBeVisible();
  await explorePage.openLiveView();
  await expect(page).toHaveURL((url) => livePage.matchesUrl(url));
});
```

Keep page-specific locators and actions in the model; keep scenarios and
user-facing assertions in the test. Add shared fixtures and helpers under
`e2e/fixtures/` and `e2e/helpers/` when the suite needs them. Tests run against
Chromium using the project's desktop viewport.

## Shared object models

The model hierarchy in `e2e/fixtures/base.ts` provides:

- `ObjectModel`: the internal owner of the Playwright page.
- `ComponentObjectModel`: shared `main` and `documentElement` locators.
- `PageObjectModel`: a page URL and title, `goto(options)` with a title
  assertion, and pathname matching through `matchesUrl`.
- `TabObjectModel`: a parent with a `tabs` locator, a tab name and URL, and
  `select()` which verifies navigation, selection, and visible panel content.
  Tab locators are getters so subclass names are initialized before lookup.

Use `TabObjectModel` for ARIA tabs and named tab panels. The Explore view uses
native navigation links instead, so its models retain link-based actions.
Register multiple models in one `createTest` map when a scenario spans pages;
each fixture is constructed with the same test-scoped Playwright page.

On failure, Playwright retains a trace under `test-results/` for debugging.
