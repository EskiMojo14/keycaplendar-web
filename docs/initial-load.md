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
  component that only opens a dialog should not import the dialog's form: the
  data management create buttons live in `create-fab`, apart from their forms.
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

## Load popups on demand

A button in the app shell or in `staticData` is needed at once, but what it
opens is not. Two components load that part separately. Both use `lazyModule`
from `src/shared/lib/loading/lazy-module.ts`, which can retry a failed load instead of
remembering it as `React.lazy` does. Retrying can't help an open tab once a
deployment has replaced the file, so both also offer to reload the page.

- `lazyDialog` wraps a dialog with `open` and `onClose` props. It loads the
  dialog when first opened and shows a snackbar if that fails. Call its
  `preload` when the user reaches for the button or menu that opens it. The
  account menu does so for Preferences, Edit profile, and Delete account. Use
  `onLoadingChange` to show progress on whatever opened it, as the account
  button does. Await its `load` before work that depends on the dialog opening,
  such as clearing the profile reset notice.
- `LazyContent` loads the contents of a popover or sheet when it renders, with
  progress and a retry button in place. Render it once the content is needed or
  the page is idle. `SortModal` and Explore's filter sheet both do. In a hidden
  `Activity`, such as a preloaded side sheet, a failed load is retried when the
  content is revealed. A closed popover doesn't use `Activity`, so `SortModal`
  renders its content before opening only once `preload` has succeeded.

```tsx
const PreferencesDialog = lazyDialog(async () => {
  const dialog = await import("#/shared/components/prefs/dialog");
  return dialog.PreferencesDialog;
});
```

A heavy module stays on every page while anything in the route tree still
imports it, so check all of its importers. Sort controls, filters, and account
dialogs all use the autocomplete field, which brings a combobox and a virtual
list.

### Prepare content opened by a tap

A pointer moving to a button gives time to load what it opens, but a tap gives
none. When the first open would noticeably wait, prepare the content with
`onPageIdle` from `src/shared/lib/loading/on-page-idle.ts`, as Explore's filters and
`SortModal` do. It waits for the page to load and the browser to be idle. Every
visit then pays for that work, so use it for common actions, and leave rare
ones, such as account dialogs, to `preload`.

## Start data without waiting for it

A loader can start a query without awaiting it. The page renders at once, and
on a server render the result streams into the same response.

- On signed-in pages, start the data that a form or dialog will need this way,
  so it doesn't wait for the component's code first. Await only the data the
  page itself needs. Catch the rejection, because the component's boundary
  reports the failure:

  ```ts
  void queryClient.query({ ...getAllMaterials(supabase), staleTime: "static" }).catch(noop);
  ```

- On public pages, don't stream optional data. It makes every document larger,
  including cached ones: Explore's filter options nearly doubled its compressed
  size and made a throttled phone interactive about 0.65 seconds later. Load it
  in the browser with `onPageIdle` or when it is used.
- A streamed query that fails on the server reaches the browser as an error, so
  its boundary needs a Retry button. The response headers have already been
  sent, so `preventSharedCaching()` can't stop a shared document from keeping
  that error. See [Server responses](server-responses.md#complete-renders).

## Fonts and artwork

- Request only the font axes that styles use. `symbolsUrl` in
  `src/shared/components/symbol/index.tsx` leaves out the weight axis, which
  would add about 90 kB; change a symbol's apparent weight with
  [grade](foreground-grade.md) instead. Optical size stays because it keeps
  symbols and headings clear at different sizes.
- An SVG that embeds bitmaps can be many times larger than it needs to be. Keep
  it as the source, add it to `scripts/generate-artwork.ts`, and display the
  WebP that `vp run generate-artwork` writes.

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
