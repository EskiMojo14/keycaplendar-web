# Tabs

Use `Tabs`, `TabList`, `Tab`, `TabPanels`, and `TabPanel` from
[`shared/components/tabs`](../src/shared/components/tabs/index.tsx) for
instant, in-page content changes. Use `TabNav` with `InternalLinkTab` or
`ExternalLinkTab` when switching URLs. Route navigation stays native navigation,
not an ARIA tab widget.

## Local content

```tsx
<Tabs defaultValue="calendar">
  <TabList aria-label="Explore">
    <Tab value="calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
      Calendar
    </Tab>
    <Tab value="live">Live</Tab>
  </TabList>
  <TabPanels>
    <TabPanel value="calendar">Upcoming releases</TabPanel>
    <TabPanel value="live">Open group buys</TabPanel>
  </TabPanels>
</Tabs>
```

Provide either `defaultValue` for uncontrolled selection or `value` with
`onValueChange` for controlled selection. Values must be unique within a group.
Keep tabs as direct children of `TabList`; give every tab a corresponding panel.
The component generates group-specific tab/panel IDs and accessible
relationships. Inactive panels remain mounted but are hidden, preserving forms
and other local state. Initial selection and hidden state render on the server.

Label each list with `aria-label` or `aria-labelledby`. Arrow keys move focus
between available tabs, wrap at either end, and respect RTL. Home/End reach the
first/last available tab. Select the focused tab with Enter or Space, or click
a tab to select it directly. Tab exits the list into the selected panel by default;
set `TabPanel tabIndex={-1}` when its content already starts with a focusable
control. Disabled,
`aria-disabled`, hidden, and inert tabs are skipped; disabled activation and
cancelled click handlers do not change selection. Consumer key handlers can
cancel the list's keyboard behavior.

Selected tab labels use emphasized title-small typography. The tab component
uses `WillEmphasize` to reserve both label widths so changing weight does not
move adjacent tabs. See [Selection typography](selection-typography.md) when
applying the pattern to other components.

`TabList orientation="vertical"` uses Up/Down instead of Left/Right. Its
placement beside panels is the consumer's layout responsibility. Local tabs
use React Aria's `FocusScope` to traverse the rendered tabs. Focus movement
doesn't switch panels, and the selected tab remains the entry point when
returning to the list. Use `TabNav` for route navigation instead.

## Loading boundaries

Each local `TabPanel` owns a Suspense boundary inside its labeled panel element.
An inactive panel can suspend without replacing the selected panel, and the tab
strip stays available while the selected panel loads. Routed `TabPanels` owns
the equivalent boundary around its content, inside the transition scope.

Both use `LoadingPlaceholder` with the accessible label **Loading tab**. It shares
the global pending view's centering, 24px padding, and fluid 48–96px expressive
indicator. Resolving the suspended content replaces the placeholder normally;
no separate loading state or timer is needed.

Suspending reads must happen in a component **inside** the panel. A route
component that suspends before returning its `TabPanels` is above this boundary
and still uses an outer fallback. Router loader/pending behavior and React's
transition-based retention of already visible content are unchanged.

## Panel transitions

Wrap the group's panels in one `TabPanels` container, leaving `TabList` outside.
`TabPanels` is the clipping and element-view-transition boundary, so the tab
strip and other components remain interactive. Existing bare `TabPanel` usage
still switches content immediately; add this wrapper to enable panel motion.
For vertical layouts, position `TabPanels` beside `TabList` instead of placing
individual panels in the outer grid.

`TabPanels` and its visible panel grow to fill the available space when the
wrapper is a flex item. The application shell does this automatically for
route panels directly inside its main region. There the transition scope spans
the available page width, while the responsive content margins and maximum
width apply to each panel. For local tabs, use a column flex
layout on the surrounding `Tabs` when the panel should fill remaining height.
Panel content can still grow beyond the available space.

When `Element.startViewTransition` is available and reduced motion isn't
requested:

- Below 905px panel width, the entire outgoing panel slides away while the incoming panel
  slides in from the next tab's direction, without fading.
- From 905px panel width, panels slide 24px in that direction while crossfading.
- Direction follows the tabs' DOM order, reverses for RTL, and uses the vertical
  axis for a vertical tablist. Both movements use the shared default spatial
  spring; crossfading uses the default effects spring.

This works for uncontrolled selection, controlled callbacks, and programmatic
controlled-value changes. `Tabs` still owns selection; `TabPanels` holds only the
outgoing rendered value until the browser has captured it. Rapid changes cancel
obsolete transitions, including a return to the still-visible outgoing panel,
without losing selection callbacks or resetting mounted panel state.
If an action inside the outgoing panel changes selection, focus returns to the
newly selected tab instead of being lost when that panel becomes hidden.

Unsupported browsers and reduced motion switch immediately. There is no
document-wide transition fallback. Scoped transition names don't leak into
global route transitions or other tab groups, and the panel container's own
snapshot retains clipping. Unexpected transition failures are reported rather
than silently hidden.

## Route navigation

```tsx
<TabNav aria-label="Explore views" panelId="explore-content">
  <InternalLinkTab to="/{-$tab}" params={{ tab: "calendar" }}>
    Calendar
  </InternalLinkTab>
  <InternalLinkTab to="/{-$tab}" params={{ tab: "live" }}>
    Live
  </InternalLinkTab>
</TabNav>
<TabPanels id="explore-content">
  <Outlet />
</TabPanels>
```

`InternalLinkTab` uses TanStack Router's typed `createLink` integration and its
`aria-current="page"` state. It accepts the normal router link props, including
`activeOptions`, `resetScroll`, and `viewTransition`. `ExternalLinkTab` accepts
native anchor props; supply `aria-current="page"` for the current destination.
Both accept an optional decorative `icon` and disabled states consistent with
our other link components.

These are ordinary links with normal Tab/Enter, modified-click, and context-menu
behavior, not a roving-focus tablist. Keep the navigation and panel wrapper in a
persistent layout route, with only the routed content inside `TabPanels`.
`panelId` connects the navigation to that wrapper; it doesn't introduce ARIA tab
roles or duplicate router selection state.
Read panel content from its committed route match with `getRouteApi(...).useParams()`
or `useLoaderData()`. Deriving content from the latest location can replace the
outgoing content before its snapshot is captured.

Explore reads the catalogue in pages, using the computed catalogue status for
Calendar (ongoing or future), Live (ongoing), and Previous (closed or cancelled).
IC includes sets without a group-buy date that are neither closed nor cancelled,
Timeline includes sets with one, and Archive includes all sets. Signed-in users' hidden sets are
excluded. All three catalogue pages use shared [server-side grouping and pagination](catalogue-results.md).
Explore and My Sets load 48 group occurrences per page; Search loads 24.
More results load near the end of the list, with a manual button and a
retry if loading fails. The card/list preference and result actions are shared
with Search.
Appending a page without changing existing result order skips result snapshots;
sorting and filtering still use the scoped position transition.

The application's router detects navigation between links in the same connected
group, including programmatic navigation and Back/Forward. It derives direction
from link order and applies the same full-distance/24px slide and optional
crossfade as local panels. RTL and vertical navigation are supported. Only the
matching group participates, so multiple groups don't duplicate snapshot names.
The tab strip and primary navigation remain visible without crossfading.
Tab destinations and aliases match by origin and pathname, ignoring search
parameters and fragments. Navigation within the same pathname does not start
a directional tab transition.

Local and routed panels both use element-scoped transitions. The application's
router installs `setupTabNavigationTransitions` from `tabs/transitions` once.
It adapts the router's `startViewTransition` commit callback after loaders are
ready, consuming the per-navigation preference just like the normal document
transition path. This preserves loading, pending views, cancellation, and
destination focus without intercepting native clicks or freezing the whole page.
This adapter depends on the router's transition hook and pending preference;
keep the route/navigation regressions when upgrading TanStack Router.
Other router instances, including the Storybook demo, install the same adapter
with `defaultViewTransition: true`.

Connected-group navigation, including Back/Forward, always opens the destination
at the top and skips router scroll restoration for that navigation. The adapter
resets the panel's scrolling ancestors inside the update callback, before the
new state is captured. Old snapshots are positioned against the scope, so it
offsets them by the reset distance (`--_tabs-scroll-shift`) to keep them where
they were captured. Horizontal slides never bring off-screen content into view,
so named panel parts outside the visible part of the scope are marked with
`data-tabs-offscreen` and excluded from both captures. Vertical transitions
capture every part.

Unsupported element transitions and reduced motion switch panels immediately,
without falling back to a document-wide transition. External document navigation
is unchanged.

A navigation that changes only the search params of a connected tab's page,
such as switching a view within it, crossfades that tab's panel instead of the
whole page, and keeps its scroll position. The fade runs with reduced motion
too, since nothing moves. The adapter matches the tab by path rather than
`aria-current`, because the tab's link can still carry the old search params
when the transition starts. Navigations that pass `viewTransition: false`, such
as filter changes, are unaffected.

Omit `panelId` to retain the application's ordinary global fade-through.
Navigation outside a connected tab group also keeps that global transition.
Explicit router `viewTransition` options remain authoritative.
When a tab can represent an additional URL, set `data-tabs-alias` on its link
to that alternate URL so the adapter recognizes either destination as the same
tab. Explore uses this for the default `/` calendar route.

## Appearance

`Tabs` and `TabNav` accept `variant="primary"` (default) or `"secondary"`.
Primary tabs stack optional 24px icons above labels and use a 3px content-width
indicator. Secondary tabs put icons beside labels with a 2px full-tab indicator.
Vertical lists use a static inline-end indicator.

Colour management groups matching colours into secondary tabs by colour system.
Each panel loads its own batches of 48 colours and preserves its loaded results
when switching systems. Each system lists its colours in rainbow order by OKLCH
hue, starting from red, with pinks after purples. Neutrals (chroma below 0.02)
follow from light to dark, then colours without a hex by code. Each item with a
hex applies that colour's [palette stylesheet](image-palettes.md#palette-stylesheets).
Changing the search resets the tabs and their pagination.
If the selected system disappears after an edit or deletion, the first remaining
system becomes active. Colour-system management remains a separate list.

Tabs fill the available width by default. `responsive` switches horizontal
tabs to content width from the shared 905px large-tablet breakpoint. Narrow
lists scroll rather than wrapping. Native thin scrollbars preserve an overflow
affordance; keyboard and programmatic selection reveal the selected local tab.
Route navigation reveals the current link on load, navigation and resize.
Revealing an item scrolls only its list, without moving the page or changing
the browser's sequential-focus starting point.
Overflowing horizontal lists reserve a 52px leading offset for the first
scrollable tab. Lists that fit use no extra offset, and there is no trailing
offset.
`TabNav` also accepts `orientation="vertical"`.

Styles load through the shared head-linked stylesheet. Typography always pairs
title-small with its tracking token. Shared density offsets preserve at least
48px interaction targets. The existing ripple supplies press feedback; effects
and moving horizontal indicators use spring tokens only when motion is allowed.
When a route tab becomes current, the Favourites star pops, the Shipped truck
rolls forward, and the Previous clock hands tick backward and settle inside
the stationary arrow. Explore's Timeline and Statistics' Timelines use the
same pulse along the line between nodes. Explore's Archive sends a dot once
around its infinity symbol; the dot starts and ends hidden behind the crossing,
clipped where the broken strand stops so the glyph's clearance stays clear.
Reduced motion skips these movements
and keeps the normal selected icons and underline.
Primary tabs colour the selected label with `primary`, and secondary tabs with
`on-surface`; the indicator is `primary` in both.
Indicators use borders so selection remains visible in forced-colors mode.
Without CSS anchors, a static tab underline remains; browsers without anchor
interpolation move the anchored underline immediately.

## Upstream provenance

Adapted from [EskiMojo14/eskimojo's tabs](https://github.com/EskiMojo14/eskimojo/tree/20f7ad2d1bebd7495eb4025840b34aaf70a2272d/src/shared/components/tabs),
revision `20f7ad2d1bebd7495eb4025840b34aaf70a2272d`. The component's
[MIT notice](../src/shared/components/tabs/LICENSE) is retained.

Local changes reuse project tokens and ripple, add tracking, preserve native
navigation semantics, use project-standard internal/external link names, keep
scrollbars and forced-colors-safe underline fallbacks, and omit upstream haptics
and tab-specific global view transitions. Refresh by comparing against this
pinned revision and retaining those integrations, stories, and focused
interaction tests rather than replacing local files wholesale.
