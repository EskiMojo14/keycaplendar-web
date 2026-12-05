# Dependency patches

- [Netlify Edge Functions Dev 2.0.11](@netlify__edge-functions-dev@2.0.11.patch):
  Replace the obsolete Deno `--allow-scripts` flag with
  `--node-modules-dir=manual`, matching
  [upstream PR #790](https://github.com/netlify/primitives/pull/790).
  Remove after upgrading to a release containing the fix and verifying the
  E2E development server starts with the current Deno runtime.

- [Material Color Utilities 0.4.0](@material__material-color-utilities@0.4.0.patch):
  Add missing `.js` extensions to relative imports in published JavaScript and
  declaration files. The upstream barrel import otherwise fails in strict Node
  ESM with `ERR_MODULE_NOT_FOUND`, preventing server-side image palettes.
  Tracked in [upstream issue #195](https://github.com/material-foundation/material-color-utilities/issues/195).
  Remove after upgrading to a release that fixes these imports, then run the
  image palette tests, especially the unbundled Node ESM regression, without
  the patch.

- [TanStack Router Core 1.171.39](@tanstack__router-core@1.171.39.patch):
  Handle `ViewTransition.ready` when rapid navigation supersedes a transition.
  Upstream returns only `updateCallbackDone`, so an expected cancellation can
  become an unhandled `AbortError` even though navigation succeeds.
  [Upstream issue #8776](https://github.com/TanStack/router/issues/8776) remains
  open. The patch ignores only `DOMException` cancellations named `AbortError`;
  other readiness failures are logged explicitly. DOM-update failures still
  propagate through the original `updateCallbackDone` promise.
  Source, ESM, and CommonJS entry points carry the same change.
  Remove after upgrading to a release that handles readiness rejections, then
  run the rapid-navigation browser regression without this patch.

- [TanStack Start Plugin Core 1.173.0](@tanstack__start-plugin-core@1.173.0.patch):
  Detect the dev SSR middleware by the `runner.import()` capability it uses,
  rather than `RunnableDevEnvironment` identity or the presence of
  `dispatchFetch`. On Vite 8, the latter is present even when the environment
  supports `runner.import()`, so the middleware is silently skipped and routes
  return `Cannot GET /`. Forcing installation also failed when Vite+ loaded a
  second Vite core instance. See [upstream issue #7614](https://github.com/TanStack/router/issues/7614).
  Remove after upgrading to a release with capability-based middleware
  detection and verifying SSR routes render under Vite 8 without the patch.

- [PostCSS Extend Rule 4.0.0](postcss-extend-rule@4.0.0.patch):
  Resolve multiple `@extend` directives under one rule or conditional block
  before replacing the shared ancestor. The upstream implementation replaces
  the ancestor while traversing it, leaving subsequent directives detached and
  unable to find their placeholders. This also addresses the multiple-extends
  case in [the upstream issue](https://github.com/csstools/postcss-extend-rule/issues/10).
  Remove after upgrading to an upstream release that handles these cases and
  verifying the CSS pipeline regression tests without the patch.
