# Dependency patches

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
- [PostCSS Extend Rule 4.0.0](postcss-extend-rule@4.0.0.patch):
  Resolve multiple `@extend` directives under one rule or conditional block
  before replacing the shared ancestor. The upstream implementation replaces
  the ancestor while traversing it, leaving subsequent directives detached and
  unable to find their placeholders. This also addresses the multiple-extends
  case in [the upstream issue](https://github.com/csstools/postcss-extend-rule/issues/10).
  Remove after upgrading to an upstream release that handles these cases and
  verifying the CSS pipeline regression tests without the patch.
