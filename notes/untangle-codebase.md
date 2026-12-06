# Codebase untangle

Audit scope: the application routes and shared modules, source utilities,
tooling, E2E fixtures, tests, and Supabase migrations. The baseline was
`vp test` (143 files, 977 tests passed) and `vp check` (formatting, lint, and
types passed).

## Decision log

- Normalize admin user-list filter dependencies once and use that derivation
  from both the route loader and list. This prevents their query inputs from
  drifting while preserving the shared query-options factories and normal
  loader prefetch/cache behavior.
  - `src/routes/_signed-in/admin/users/index.tsx` and
    `src/routes/_signed-in/admin/users/-components/list/index.tsx` previously
    repeated filter-role sorting before using the same query-options factories.
- Advance Playwright's clock past the search-history debounce in the search
  E2E test instead of waiting 2200 ms of wall-clock time. This keeps the
  negative history assertion while removing a slow, timing-sensitive sleep.
- Remove the comment in `src/utils/index.ts` that restates the adjacent
  enumerable-key result.

## Reviewed and retained

- Keep the admin loader's prefetch and its existing error handling: both the
  loader and list use the same query-options factories, so this is cache
  warming rather than competing query ownership.
- Keep account/session reconciliation in the root layout and search URL,
  debounce, history, IME, and suggestion state together. The audit found
  coordinated single-owner behavior, not an independently changing boundary.
- Keep the local-only test-admin exclusion in its query. It is an explicit
  local test-data rule; no pagination failure was demonstrated.
- Keep the local OAuth fixture's `failFirst` option and authorization-failure
  branch. `src/routes/sign-in.e2e.test.ts` passes it to exercise the PKCE retry
  flow, so this is a required cross-folder test dependency rather than dead
  code.
- Keep preference-specific named server functions and provider wiring. Shared
  persistence and mutation behavior already lives in common helpers; a
  registry would add indirection and type complexity without removing the
  explicit public wiring.
- Keep optional sound-failure handling and its explanatory comments, the
  account-deletion recovery path, and the root/search/admin retry behavior.
  These encode explicit recovery or best-effort product behavior.
- Keep the typeahead test's 550 ms wait: it specifically lets the interaction
  timeout expire, and fake-timer compatibility with the browser test setup was
  not established.
- Keep admin E2E timing: sound assertions need to detect delayed effects, and
  the other delays are deliberate stimuli for pending or stale-request
  behavior.
- Keep the database fixture's `baseURL` guard because it asserts the E2E server
  context, and keep the SQL migration retry because it handles concrete
  concurrent role/assigner changes while acquiring locks.
- Keep the generated-motion script's top-level write: it is an explicit CLI
  entry point, not an imported application module.
- Keep the synthetic tab-helper test, CSS configuration smoke test, and
  placeholder story assertions. They cover their respective helper/config or
  declared placeholder contracts; no concrete invalid assertion was
  established.
- No tests were removed: the audit found no test proven to be unable to catch
  a real regression.
- No disabled tests or other confirmed redundant comments were found in the
  audited scopes.
