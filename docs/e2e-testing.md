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
Shared fixtures and helpers can live in `e2e/fixtures/` and `e2e/helpers/` when
multiple specs need them.

Use Playwright Test's `test`, `expect`, and `page` APIs from `@playwright/test`.
Tests run against Chromium using the project's desktop viewport. Prefer
accessible roles and names, and assert observable user outcomes such as
navigation and visible content.

On failure, Playwright retains a trace under `test-results/` for debugging.
