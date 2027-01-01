# State management

The app's Redux Toolkit store is created by `makeStore` in
[`src/shared/store/index.tsx`](../src/shared/store/index.tsx). `getRouter`
creates one store per router instance, keeping server-rendered requests isolated.
`setupReduxIntegration` in
[`src/shared/store/router.tsx`](../src/shared/store/router.tsx) provides the
store to route components and composes Redux with TanStack Router's existing
wrapper and hydration hooks.

Use the typed `useAppSelector`, `useAppDispatch`, and `useAppStore` hooks from
[`src/shared/store/hooks.ts`](../src/shared/store/hooks.ts). Add application
slices to `rootReducer` in
[`src/shared/store/reducer.ts`](../src/shared/store/reducer.ts). Listener
middleware is available through the typed `addAppListener` action in
[`src/shared/store/listener.ts`](../src/shared/store/listener.ts).
For queued app feedback, see [Snackbars](snackbars.md).

The `ui` slice holds transient state shared across the application shell and
route content. Its modal actions identify each modal by name; `modalOpened`
accepts any required props, `modalClosed` removes them, and `selectModalOpen`
and `selectModalProps` read their state. The Redux router integration
dispatches `pageLeft` when a navigation to a different page commits, just before
the new page renders, meaning its deepest matched route changes; the `ui` slice
then closes every modal. Modals opened while that navigation loads close too,
and a navigation redirected back to the page it started on keeps them open.
Changing only params or search stays on the page, so the Explore filter sheet
stays open across Explore tabs but closes when leaving Explore. A layout route
whose children are views of one page, such as Statistics, sets
`staticData.singlePage`, so moving between them keeps modals open too. Routes do not
close their own modals in `onLeave`.
The profile, designer, vendor, material, and manufacturer dialogs each have one
modal state: without a name (or designer
username) it creates an item; with one it edits that item. Editing dialogs read
initial values from their queries and retain drafts during refreshes.
The colour and colour-system dialogs likewise use one modal state each; an
optional original record selects edit mode and preserves its initial values
while catalogue queries refresh.
This state is not persisted or included in server hydration.
It also holds the active keyset detail-transition source. The router sets it
synchronously before taking a navigation snapshot, so both a departing grid and
a grid remounted by Back render the same selected occurrence. The detail history
entry stores the originating list entry's key and occurrence identity; navigation
between unrelated history entries clears the transient selection.

## Local UI transitions

Use `useLocalSlice` from `use-local-slice` for local reducer state. It uses
Immer, as Redux Toolkit does, so reducers follow the same draft rules as store
slices. Type payload actions with Redux Toolkit's `PayloadAction`.

Immer freezes the state a reducer returns, so use `usePlainLocalSlice` from the
same package for state holding React elements or other objects that must stay
mutable, as the navigation rail does for its FAB. Its reducers return new state
instead of changing a draft.

Use slices for values that change together through named events. The Markdown
editor groups its Edit and Preview phases with formatting feedback; the colour
picker groups its requested colour and field draft, so replacing the colour
discards the draft in one transition instead of several independent setters.

When a flow moves through phases, hold the phase in one discriminated union
instead of several flags, so combinations that make no sense can't be written.
Put data that only one phase has on that phase: the sign-in panel's code step
holds the address the code was sent to, and a failed lazy dialog holds its
snackbar's ID. Use the same unions in refs and effects for gestures and timers
that don't affect rendering, such as the carousel's drag. Don't copy state that
something else owns, such as a query's or mutation's status, into a phase.

Two flows recur, so they have shared hooks:

- [`useExitingItem`](../src/shared/hooks/use-exiting-item.ts) keeps an item
  displayed until its exit animation finishes, for the snackbar and banner hosts.
- [`useScopedViewTransition`](../src/shared/lib/view-transitions/use-scoped-view-transition.ts)
  runs one element-scoped view transition at a time, so the latest change wins,
  for tab panels and keyset results.

A debounced search box that writes to the URL uses
[`useSearchDraft`](../src/shared/components/search/use-search-draft.ts), which
replaces the draft only when something else changes the query.

A single independent value does not need a slice. Native checkbox, radio and
switch selection remains browser-owned when uncontrolled. Keep DOM handles,
timers and pending browser work in refs/effects rather than reducer state.

## Preference injection

Theme, contrast, colour style, density, view, sound, haptics, and seed color have independent contexts and hooks in
[`prefs/context.ts`](../src/shared/components/prefs/context.ts), using
`required-react-context`. Each hook returns the preference and its named setter,
such as `{ theme, setTheme }`. Reading outside a provider uses the shared default;
attempting an update without a provider throws rather than silently doing nothing.

The root loader reads all preferences with one server function and one
`user_settings` lookup, cached by account identity in TanStack Query, then supplies the `value` prop to each
provider in [`prefs/provider.tsx`](../src/shared/components/prefs/provider.tsx).
Providers apply optimistic updates, serialize saves with React action state,
and use mutation options to invalidate the preferences query before refreshing the
root loader after saving. Auth identity changes remove cached preferences and
cancel in-flight reads. Failed saves restore the loader value
and show a snackbar. The document reads the contexts to render theme, contrast,
and density attributes on the initial server response and subsequent updates.
Pending and failed root loads use the defaults while the router shows its fallback.
The existing account-first, cookie-fallback persistence remains unchanged.

In the Preferences dialog, the Appearance tab edits theme, contrast, and colour style,
and the General tab edits density and view, through these hooks. Connected button groups are shown on larger screens; phone layouts
use autocomplete fields bound to the same values. Selections save immediately;
closing the dialog does not apply or discard changes.
The [colour style](image-palettes.md#colour-styles) changes every palette on the
page, so `useColorStyleTransition` first loads the restyled stylesheets for the site
and the palettes on screen, then switches them all in one reveal. It also loads
off-screen palettes whose links have a `precedence`, as React would otherwise hide
their content to wait for them, and copies the `precedence` to the links it adds so
that the next change finds them too. If the site's own
palette can't load, the style stays as it was and a snackbar says so. Hovering or
focusing a style for 100ms preloads the same stylesheets. Contrast
uses the same reveal, without anything to load first. Theme switches at once,
because sweeping between light and dark is disorientating. Pressing during a
reveal ends it, then focuses and clicks the control underneath, or moves a colour
slider to that point, rather than closing the dialog.
The General tab also has sound and haptic feedback [switches](switches.md). Sound is
off by default and haptics are on. Sound's
supporting text credits the Google sound resources under CC BY 4.0 and links to
the license; the switch uses that text as its accessible description.
Both boolean preference cookies store `"true"` or `"false"`, parsed with
`v.parseBoolean()`; their account columns store nullable booleans.
Components read them through `useSoundEffect` and `useHapticFeedback`; see
[Sounds](sounds.md) and [Haptics](haptics.md).
Both layouts use the labels and icon names in the [preference copy](../src/shared/components/prefs/copy.ts),
and [the symbol registry](../vite/known-symbols.ts) reads those same names for the production font subset.

The Seed colour tab uses the [HCT picker](color-pickers.md). Edits update the
picker immediately and preview the matching palette in memory, at most once per
animation frame; TanStack Pacer saves the last color after 450ms of inactivity.
The preview stylesheet supports all contrast settings and does not issue a
palette request for each edit. A settled custom seed is saved and then uses a
[palette stylesheet](image-palettes.md#palette-stylesheets), including on the
initial server render. Restoring the default clears the seed cookie and stores
`null` for signed-in users. With no saved seed, the picker displays `#009688`
as a fallback without marking Teal selected, and the app uses the shipped
palette without loading another stylesheet, unless the colour style isn't Tonal. Choosing Teal explicitly stores
`#009688` and loads its generated palette, whose secondary and tertiary roles
differ from the shipped defaults, which use their own tertiary seed.

Stories and isolated tests inject the contexts directly, without router, Redux,
or server dependencies:

```tsx
const [theme, setTheme] = useState<ThemePreference>("light");

return (
  <ThemeContext value={{ theme, setTheme }}>
    <Preview />
  </ThemeContext>
);
```

Storybook injects setters that update toolbar globals. The Seed colour toolbar
global offers each Material Design 2 colour's 500 shade as a preset. It
injects `SeedColorContext` and applies the generated
[palette](image-palettes.md#palette-stylesheets), following the contrast global
and persisting across stories. Preference schemas and
defaults live in `src/shared/constants/preferences.ts` and are shared with the
server persistence code; do not import persistence functions to read defaults.
