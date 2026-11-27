# Browser polyfills

Browser support is initialized by `loadBrowserPolyfills` in
`src/shared/lib/browser-polyfills.ts`, not by individual components.

The loader skips server execution and feature-detects the native properties:

- Missing `HTMLElement.prototype.popover` loads `@oddbird/popover-polyfill`.
- Missing `HTMLButtonElement.prototype.interestForElement` loads `interestfor`.

Popover support finishes loading before interest invokers, which depend on it.
Supported browsers retain their native implementations. Import failures reject
initialization rather than silently allowing partially supported interactions.

## Entry points

- The root route awaits initialization at module scope, before the client route
  can render or hydrate. The server path does not access DOM APIs.
- Browser tests await it in `test/browser/setup.ts`, before tests run.
- Storybook's preview `beforeAll` hook awaits it before stories render. The
  preview itself remains synchronous because multiple story modules import it.

The shared loader is an ordinary async function, not a top-level-await module
shared by several importers. This avoids the older Safari concurrent module
evaluation problem. The root route's dependent component modules only define
components at import time; they use browser features when rendering or handling
events, after initialization.

Components can assume these polyfills are ready in these environments. When
embedding them in another browser entry point, await `loadBrowserPolyfills`
before mounting React.

Keep component-specific compatibility behavior local: menu invoker attributes,
keyboard navigation and anchor positioning, and tooltip dismissal/placement
fallbacks aren't global polyfills.

See [menus](menus.md) and [tooltips](tooltips.md) for those interaction contracts.
