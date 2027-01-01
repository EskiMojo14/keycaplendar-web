# Responsive navigation

`NavigationRail` presents the same destinations as an MD3 collapsed rail on
larger windows and a bottom navigation bar on phones and small tablets. Use 3–5 top-level
destinations so the same set works in both layouts. Labels are always visible;
keep them short and meaningful. This is page navigation, not a tab list or
application-command menu.

Current destination labels use emphasized label-medium typography and
`WillEmphasize` to reserve both label widths and own smooth weight transitions,
which are disabled for reduced motion. See
[Selection typography](selection-typography.md).

## Layout and links

```tsx
import {
  ExternalLinkNavigationItem,
  InternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";

<NavigationRailLayout
  navigation={
    <NavigationRail aria-label="Primary">
      <InternalLinkNavigationItem
        to="/"
        activeOptions={{ exact: true }}
        icon={<MdSymbol>calendar_month</MdSymbol>}
      >
        Calendar
      </InternalLinkNavigationItem>
      {/* Add the other top-level destinations using the application's routes. */}
    </NavigationRail>
  }
  contentProps={{ id: "main-content", "aria-labelledby": "page-title" }}
>
  <h1 id="page-title">Calendar</h1>
  {/* Page content; only a `Pane` may add its own main element. */}
</NavigationRailLayout>;
```

`NavigationRailLayout` owns a viewport-height grid and gives its children's
container the `main` role. With `pane`, the page's [`Pane`](panes.md) supplies
the main region and footer instead, and the layout leaves out both. It uses a
role because switching between `main` and `div` elements would remount the page.
Find the main region with `mainSelector`, which matches either.
Put a page's own `header` or `footer` elements inside a `section` or `article`,
or they can count as the page's banner or footer landmark. Optional `header` and `footer` slots appear before and after
`main` in the same scrolling region, outside the main landmark. The application
uses the header for its [route-driven top app bar](top-app-bar.md#application-shell).
The content and navigation scroll independently. The grid
reserves navigation's actual size rather than relying on fixed positioning,
duplicated padding, or JavaScript height measurement. Long labels, text scaling,
safe-area padding, and the final page action therefore don't overlap.
`contentProps` forwards main attributes/ref; its default `tabIndex={0}` makes
the content region keyboard-accessible. Use `contentProps.id`
for a skip-link target. The outer layout forwards div attributes/ref.

Main content has 1rem margins, vertical padding and gaps on phones, and 2rem
elsewhere. On large tablets it is centred within a 56.5rem maximum width,
including 2rem horizontal padding. Laptops use 12.5rem side margins; desktops
centre the content at a maximum width of 1024px. These widths and margins are
relative to the space remaining beside the navigation rail.
Browsing pages, such as keyset grids, use `contentWidth="wide"` to make more
of wide windows: laptops keep the 2rem margins, and desktops centre the
content at a maximum width of 100rem. Routes opt in with
`staticData.contentWidth`; the deepest match that sets it wins. Explore, Search
and My Sets are wide; reading pages, forms and management lists keep the
default width.
When `TabPanels` is a direct child of the main region, its transition boundary fills
that space and its individual panels receive the margins and width instead.

The shared `--phone` and `--tablet-small` media queries use bottom navigation
through 904px. From 905px, the rail occupies the leading column instead. Logical grid
placement follows RTL. Navigation stays first in DOM/Tab order at both sizes,
and resizing neither duplicates nor remounts destinations. The wrapper must
receive `NavigationRail` directly through `navigation`.

Rail destinations are centred vertically independently of the FAB. On short
screens, the destination list scrolls rather than overlapping the FAB.

On keyset detail and editor pages, `staticData.hideMobileNavigation`
replaces bottom navigation with the page's floating toolbar. On detail pages,
signed-out users get only sharing and seed-colour actions; signed-in users also
get saved-set controls.
Navigation remains available on larger screens and on route error or not-found
fallbacks. The bottom bar translates out and back in; outgoing links become
inert immediately, and reduced motion removes the translation. Detail pages
retain its layout space; the editor lets content scroll behind the toolbar
instead. During exit, the
bar stays above the incoming toolbar and shared-element snapshots. Its floating
FAB fades and shrinks with the existing FAB exit transition rather than lingering
above the departing bar. Showing navigation restores the same FAB element;
reduced motion hides and restores it without animation.

The detail page's palette applies to the application shell, including that
reserved space. Preferences remain in the global palette because the dialog is
portaled to the document body, outside the route-coloured shell.

The application displays its logo and wordmark in the Explore app-bar title.

Pass a [FAB element](fab.md) to `NavigationRail`'s optional `fab` slot. Use
`InternalLinkFab` for application navigation and `Fab` for commands. The element
appears centred at the top of the rail, and is fixed to the viewport's
trailing edge above bottom navigation on phones and small tablets. A
`ResizeObserver` measures navigation's actual height, including safe areas and
wrapped labels, to position the floating FAB. The rail FAB has no
elevation, including on hover and press; the floating FAB retains its normal
elevation. The same button remains mounted when resizing. The shell leaves room
for the largest supported FAB inside `main` and keeps focused content clear of
it with scroll padding. No clearance is added below the footer, so showing a FAB
does not lift the footer away from bottom navigation. The
standalone rail expects its caller to reserve equivalent content space when
using the floating FAB.

When routes add or remove a FAB, it rotates while expanding or collapsing
smoothly along with its space in the rail. An outgoing FAB becomes inert
immediately and unmounts after the transition. Reduced-motion preferences disable
this animation.
Switching between different FAB elements uses a short rotational crossfade while
the rail space smoothly adjusts to the incoming action's size. Only the incoming
action is interactive or exposed to assistive technology. Reusing the same element
across routes avoids the swap animation; reduced motion replaces the action and
resizes the space immediately.

Editors and admins receive an **Add keyset** FAB by default. Keyset detail
toolbars also show an **Edit keyset** FAB for these roles, including while
saved-set status loads or fails. These are native internal links to
`/manage/keysets/create` and `/manage/keysets/edit/$id`, behind the editor/admin
route guard. The keyset editor hides the navigation FAB and provides **Save keyset**
in its floating edit toolbar; it persists the form and then shows the saved keyset's
detail page without leaving the editor in history. An editor opened from that
keyset's **Edit keyset** FAB returns to the detail entry that opened it; other
editors replace their own entry with the detail page. Either way, Back then
leaves the detail page rather than reopening the editor.
Both routes' loaders start loading the form's option lists without waiting for
them, so hovering or focusing a link to the editor fetches them before it opens.
The Profiles list does the same for its form's manufacturers and materials.
Preloads use `preloadQuery` from `src/shared/lib/query.ts`, which retries in the
browser as often as the suspense hooks do. On the server it clears a failure
instead, so the form fetches the list again. Opening the profile form also
clears failed preloads. A list that still fails shows the error in the profile
dialog, or the root error page for the keyset editor.
Detail toolbars replace bottom navigation on mobile; desktop details retain the
Add action.

The edit toolbar also offers form-session undo and redo, including list changes.
Control or Command+Z and Control or Command+Shift+Z invoke these actions outside
text fields and dialogs; text fields retain native undo and dialog edits are
recorded when saved. History is discarded when the form unmounts.

Routes can supply `staticData.fab`. The deepest matched route with
this property takes precedence over the default; `null` explicitly clears an inherited action.
The shell hides it for error and not-found fallbacks.

```tsx
staticData: {
  fab: <Fab tooltip="Create set" icon={<MdSymbol>add</MdSymbol>} onClick={createSet} />,
}
```

Keep shared elements at module scope, or memoise them when they depend on
changing data. A fresh JSX element on each render triggers unnecessary swaps
even when its component type and props match.
The shell's default Add keyset element is shared across routes, so ordinary
navigation preserves its DOM identity.

The application shell supplies `Footer`, with a native link to the project's
GitHub repository. It follows page content and stays above the bottom navigation.

Phones stack icons above labels. Small tablets (600–904px) put icons beside
labels, with the active indicator and ripple enclosing both. Tablet destinations
form a centered group, using at least 60%, 70%, or 80% of the available width
for three, four, or five items; longer labels can use more room and wrap.

The rail can also be used without the layout wrapper in a caller-owned layout.
It is not fixed or portaled: that caller must reserve its space and position it
at the leading edge or bottom as appropriate. The default wrapper is intended
as the application shell, not as a nested full-height panel.

## Current page and native behavior

`InternalLinkNavigationItem` uses TanStack Router's `createLink` integration,
typed destinations, and automatic `aria-current="page"` state. Use router
`activeOptions`, such as `exact`, to control matching. Selection isn't duplicated
in component state. Each item renders a list item containing a native anchor;
place items directly inside `NavigationRail`.

For external links or caller-managed destinations, use
`ExternalLinkNavigationItem`. It forwards anchor attributes/ref, accepts an
`icon` and a required text label as children, and uses `aria-current="page"`
for caller-controlled current-page appearance.

```tsx
<ExternalLinkNavigationItem
  href="https://example.com/calendar"
  icon={<MdSymbol>calendar_month</MdSymbol>}
  aria-current="page"
>
  Calendar
</ExternalLinkNavigationItem>
```

Icons are decorative; the visible label names the link. Material Symbols fill
automatically for the current page when their `fill` prop is not overridden.
Symbols marked `canFill={false}` use grade 200 instead; see
[Foreground grade](foreground-grade.md#symbols-without-a-fill-variant).

`#/shared/components/navigation-rail/icons` provides `ExploreNavigationIcon`
(the `explore` symbol, whose compass swings and returns),
`SearchNavigationIcon` (the `search` symbol, which scans, tilts and briefly enlarges),
`MySetsNavigationIcon` (the `bookmark` symbol, which stretches down and
returns), `ManageNavigationIcon` (the Rounded `tune` symbol, whose slider
handles move briefly) and `BarChartNavigationIcon` (the Rounded `bar_chart` symbol, clipped
into independently bouncing bars) for destinations that animate when they
become current. Their clipped copies use the same font and grade as other
symbols; the management icon stretches the tracks as its handles move. The same
`TuneSymbol` is used by the General preferences tab, with its motion driven by
the tab's selection progress.

`BarChartNavigationIcon` now renders a span instead of an SVG. Consumers
passing SVG-specific attributes should use span attributes and CSS instead;
refs should use `HTMLSpanElement`, and size can be set with `--md-comp-symbol-size`.

Icons can drive their own motion from the inherited
`--_navigation-rail-selection` number, which transitions from 0 to 1 with the
slow spatial spring only when a link becomes current. It does not animate on
initial render or deselection, so motion must return to rest at both 0 and 1.
Reduced motion skips straight to 1.

Links retain Tab/Shift+Tab, Enter, modifier clicks, middle-click, context menus,
and native Space scrolling. There are no menu/tab roles or custom arrow keys.

Prefer available destinations. When necessary, `disabled` removes the href and
Tab stop; `aria-disabled` removes the href but remains keyboard-discoverable.
Both block ordinary and auxiliary activation without invoking caller callbacks.
Keep at most one available destination current.

## Appearance and accessibility

- Current MD3 collapsed-rail sizing: 96px width, surface, elevation level 0,
  and 44px top spacing.
- Compact flexible navigation bar: 64px minimum height plus bottom safe-area
  accommodation, surface-container, and elevation level 2.
- Vertical navigation items: 24px icons, 56×32px indicators, label-medium text
  with its matching letter spacing, and secondary-container/on-secondary-container
  active colors. Current labels use secondary; inactive labels use
  on-surface-variant. The project uses squircle corners.
- Horizontal tablet items: 40px minimum indicators, 4px icon/label spacing,
  16px leading and 20px trailing padding, matching the design reference.
  Their 48px minimum link height plus bar padding gives 12px above and below
  the visible indicator at default sizing. Current icon and label both use
  on-secondary-container; neutral feedback preserves text contrast inside it.
- Full link hit areas exceed 48px in each direction for the recommended 3–5
  destinations at supported phone widths. Labels wrap rather than being hidden
  or truncated. The bar can grow, with a viewport-relative cap and scrolling
  for unusually tall content.
- Visible keyboard outlines apply to links and scrolling main content.
  Forced colors retain boundaries, disabled text, and current/focus outlines.
- Existing ripples and state-opacity tokens provide feedback. The indicator
  expands horizontally using spatial spring tokens; colors and opacity use
  effects springs. Reduced motion removes its expansion and reuses the ripple's
  non-expanding feedback.

There is no expanded drawer, hamburger menu, or badge API. The
navigation components do not manage route-content focus themselves; the
application router handles it as described below. Applications remain
responsible for meaningful route titles and headings.

Storybook's **Components / Navigation Rail** includes a responsive application
shell, five destinations, long labels, and an unavailable destination.
Shared styles load through the central stylesheet.

## Root route fallbacks

The root route supplies a `notFoundComponent` with `EmptyState`, the decorative
404 illustration, and a typed **Go home** link. Unknown paths and not-found
errors that reach the root use this view. The heading is an `h1`, so destination
focus works consistently with ordinary pages.

Its `pendingComponent` uses the existing `LoadingIndicator` labeled **Loading
page**. The router also uses this component as `defaultPendingComponent`, so
child routes without their own pending view show it while loading.
The global indicator scales smoothly from 48px to 96px with the available
content width; loading indicators elsewhere keep their existing size.
Router pending-delay and minimum-display defaults remain unchanged;
there is no separate loading timer or duplicated state.

The root `errorComponent` and router `defaultErrorComponent` use `EmptyState`
to show a generic error and a **Try again** button. Retrying invalidates route
data and resets the error boundary, covering loader and rendering errors without
exposing error details to users. Caught route errors are logged to the console.
Routes can supply their own error component when a more specific recovery is
needed.

These fallbacks render inside the document shell, so the navigation stays mounted.
The shared stylesheet centers them within the scrolling `main` area,
not the entire viewport, and allows tall content to scroll on short screens.
The illustration lives in `src/shared/assets/404.svg` and is imported inline with
`?react` through `vite-plugin-svgr`. Its painted paths use `currentColor`, inheriting
the empty state's `on-surface-variant` token in every theme and contrast mode.
SVG component imports are supported by both the app and Storybook; ordinary SVG
URLs remain unchanged.

## Global route transitions

The application router enables TanStack Router's `defaultViewTransition`.
Internal links, programmatic navigation, and browser Back/Forward use the
native same-document View Transitions API when available. External document
navigations are unchanged; unsupported browsers navigate immediately.
Navigating to the current URL reloads the route without a view transition.
Changes to the path, search, or hash remain eligible for transitions.
Individual links or navigations can opt out with `viewTransition={false}` or
`navigate({ ..., viewTransition: false })`.

Rendering pauses while a view transition captures the old page and runs the
router's update, but CSS transitions keep running meanwhile. So that state
changes made by the navigation, such as a list row taking the current-item
style, still animate on a slow render, the router pauses running CSS
transitions from the start of each navigation until the update finishes
(`holdCssTransitions` in `src/shared/lib/view-transitions/index.ts`). Content that
stays live during the view transition then animates once rendering resumes.

The root snapshot follows MD3's **top level** fade-through pattern: the old
screen fades out using the fast effects spring, then the new screen fades in
using the default effects spring. Both phases use matching duration/easing
tokens. The incoming snapshot stays transparent during the outgoing phase;
normal blending replaces the browser's default overlapping crossfade.
There is no slide, scale, or inferred route hierarchy for ordinary navigation.
When opening a keyset card, its title, designer names, period, image and live
indicator use shared-element transitions into the detail page.
The live indicator stays above the image it overlays, and during these
transitions the whole app bar uses its own `app-bar` snapshot above every
moving piece, fading through with the page, so pieces pass beneath it as they
do when scrolling. The persistent app-bar actions and the primary navigation
stay above the bar. Returning to search or My Sets pairs them
with the matching card, when it is present. Transition names are derived from
the keyset ID. Before each capture, the router marks only the card or list
pieces whose names match the keyset being opened or left
(`data-keyset-detail-match`), so other results are not captured. When grouping
repeats a keyset, only one occurrence uses its detail transition name; navigation pairs the activated occurrence. The results
grid and its enclosing tab panel release their scoped boundaries during document
transitions so the card can participate.
Opening an [update](updates.md) from the list, and returning to it, moves the
post's author, title, date, and image between the two pages in the same way. The router adds the
`update-post` transition type for this, and names derive from the post's slug.
The app bar holds still while its title slides to make room for the back button.
The pages crossfade with matched timings, so the pane around them stays steady.
Search and My Sets result updates use a scoped view transition to move cards by
keyset ID when their order changes. Controls remain interactive, and unsupported
browsers or reduced-motion preferences update the results immediately.
The animations hold their end state until the transition is ended from
JavaScript, because Chrome can briefly redraw a finished animation at its start
when the page is busy.
In card view, cards added by an update fade in while growing from 95% of their
size, and removed cards reverse this. Cards that appear without a view
transition, such as newly loaded or filtered results and further pages, enter
the same way using `@starting-style`; with reduced motion they only fade.
Server-rendered cards don't animate, so they paint immediately, and neither do
cards arriving with a page or tab transition, which already moves them.
Search and My Sets default to grouping based on the sort field: name uses the
keyset profile, date sorts use the month and year, and Best match is ungrouped.
Missing group-buy dates appear under **No date**; year- and quarter-precision
launches retain that precision in their headings. Grouping can be changed
independently and is retained in the URL. See
[Sorting controls](sorting.md#independent-grouping).
Explore and My Sets tab changes slide the old and new panels in opposite
directions without pairing individual keysets. Their results, group headings
and pagination are captured in bounded pieces that move together, rather than
capturing the full catalogue. Only pieces in view are captured, and the new tab
opens at the top; see [Route navigation](tabs.md#route-navigation). Results use
tab-specific DOM identities so a keyset present in both tabs cannot be paired across the slide. Same-tab result
updates still move matching keysets individually, with snapshots retaining
their natural proportions.
During result updates and populated tab changes, the potentially tall scoped
root is excluded from capture as well; hiding its snapshot after capture does
not prevent the browser from distorting it while the update is pending.
While a new Explore sort or grouping loads, the previous results stay
unavailable until they can animate to the new order. They fade to a dimmed state
only if loading takes longer than 200ms, so quick changes don't flash.
Connected [navigation-tab groups](tabs.md#route-navigation) explicitly opt into
directional panel slides instead; unrelated route changes retain this pattern.
Navigation between a Manage page and a deeper or shallower descendant uses the
desktop tab motion at every viewport size: a 24px directional slide and
crossfade. Returning reverses the direction, as does RTL. The app bar and page
content transition together; persistent shell elements remain stationary.
Sibling pages and navigation into or out of Manage keep the ordinary fade-through.
Explicit view-transition options remain authoritative.
The primary rail or bottom bar directly inside `NavigationRailLayout` uses a
separate `primary-navigation` snapshot. Its new image stays visible without a
fade or geometry animation above the transitioning content. The shell footer
uses its own `site-footer` snapshot with the same static treatment, excluding
it from the page fade-through. Its normal scrolling and layout remain unchanged.
The app bar's persistent account button also stays visible;
route-specific actions and the rest of the bar continue to fade with the page.
Only use one application-shell layout per document: transition names must be
unique.
Standalone rails in caller-owned layouts can opt into this same behavior with
`style={{ viewTransitionName: "primary-navigation" }}`.

Reduced motion removes snapshot animations, including the incoming delay,
rather than relying on spatial spring overrides (which do not affect opacity).
After a pathname change commits, the application router focuses a visible, enabled
`data-route-focus` target, the first visible `h1` inside `main`, or `main`, in that
order, without scrolling. This keeps app-bar branding from receiving destination
focus. Without a main landmark, the first visible page heading is used instead.
Search uses its search input as the preferred target. A non-focusable
target without `tabindex` receives `-1` so it can be focused without adding a
Tab stop. These headings show no focus ring, because they aren't interactive.
Returning from a keyset detail to Search focuses `main` instead of
the search field, so the mobile keyboard does not open. It shows no focus
ring then, but keeps it when reached with Tab. Initial loading and
same-path search/hash updates leave focus alone. This also applies without
View Transitions support and when a navigation opts out of animation.

New keyset detail entries reset the shell's content scroller to the top.
Browser history restores the saved position when returning to a previous entry,
except between connected navigation tabs, which always open at the top;
in-page navigation and explicit scroll-preserving updates retain their positions.

Rapid navigation may cancel a snapshot animation without canceling the route
change. A [version-pinned router patch](../patches/README.md) handles this
expected cancellation; unexpected snapshot-readiness failures are logged.
Navigation still completes at DOM commit rather than waiting for the animation.

## References

- Official MD3 navigation rail [specs](https://m3.material.io/components/navigation-rail/specs),
  [guidelines](https://m3.material.io/components/navigation-rail/guidelines), and
  [accessibility](https://m3.material.io/components/navigation-rail/accessibility).
- Official MD3 navigation bar [specs](https://m3.material.io/components/navigation-bar/specs)
  and [guidelines](https://m3.material.io/components/navigation-bar/guidelines).
- [AndroidX navigation tokens](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens):
  NavigationRailCollapsedTokens, NavigationRailVerticalItemTokens,
  NavigationRailColorTokens, NavigationBarTokens, NavigationBarVerticalItemTokens,
  and NavigationBarHorizontalItemTokens. Horizontal trailing padding follows
  the supplied 20px reference rather than AndroidX's symmetric 16px.
- [Kyra Labs navigation rail](https://m3e.kyralabs.dev/components/navigation-rail/)
  is an additional implementation reference; this component uses native React
  links and CSS adaptation, not its expanded/modal rail system.
- [MD3 transition patterns: top level](https://m3.material.io/styles/motion/transitions/transition-patterns#f852afd2-396f-49fd-a265-5f6d96680e16)
  supplies the fade-through pattern. Its legacy easing/duration guidance is
  adapted to this project's effects springs.
