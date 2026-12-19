# Initial load and hydration

A page is not interactive until React hydrates it, and hydration waits for every
script the page preloads. Those scripts are downloaded, parsed and evaluated on
every visit, so code that only one feature needs still delays every page when
it reaches them.

## What every page loads

The entry chunk and the root route's preloads include the whole route tree.
TanStack Router's automatic code splitting moves only a route's `component`,
`errorComponent` and `notFoundComponent` into separate chunks. Everything else
in the route options stays in the route tree, including `staticData`, `loader`,
`beforeLoad`, `head`, `validateSearch` and `pendingComponent`, together with
everything those options import.

- Keep heavy imports out of these options. Elements rendered from `staticData`,
  such as app bar content or a FAB, need small modules of their own. A
  component that only opens a dialog should not import the dialog's form.
- The root route's own module is always loaded. Load rarely used parts of it,
  such as the 404 artwork, with `lazy()` behind a Suspense boundary.

## Keep work lazy

- Do not do expensive work at module evaluation, such as building shapes,
  palettes or lookup tables. Compute it on first use and cache it at module
  level, as the loading indicator does with its morphs.
- Load feature-specific libraries where the feature is used. The colour picker
  and seed-colour preview load Material colour utilities on demand; pages that
  only display colours use the generated stylesheets instead. See
  [Image palettes](image-palettes.md).
- Keep small helpers apart from heavy dependencies. Importing a string helper
  from a module that also imports a library brings the library with it.
- Prefer a lazy dialog or tab panel to eager rendering when its content needs a
  large dependency. Tab panels already provide a Suspense loading placeholder.
- Use `<img>` or a stylesheet URL for large static artwork, unless it must be
  inline to follow theme colours. Then load the inline component lazily.

## Check a change

Build the production bundle with `vpx ./e2e/build.ts`, then check the scripts a
page preloads. The root route's `preloads` in
`dist/server/assets/_tanstack-start-manifest_v-*.js` lists what every page
loads. For a single page, serve the build and list its module preloads:

```bash
vp preview --host 127.0.0.1 --port 3003 --strictPort
curl -s http://127.0.0.1:3003/ | grep -o 'rel="modulepreload" href="[^"]*"'
```

To find why a chunk is included, search the built chunks for static imports of
its file name; preload lists in `__vite__mapDeps` belong to dynamic imports and
do not load it up front.

To measure hydration, load the production build in Chromium with CPU throttling
(for example, a rate of 4 through the `Emulation.setCPUThrottlingRate` DevTools
command) and record when the root element gains `data-hydrated`. Take the median
of repeated runs per page. When comparing two builds on a busy machine, serve
both at once, each from its own output directory with
`vp preview --outDir <dir> --port <port> --bypass-lock`, and alternate
between them so load affects both equally.
