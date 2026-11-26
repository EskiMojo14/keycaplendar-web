# Responsive navigation

`NavigationRail` presents the same destinations as an MD3 collapsed rail on
larger windows and a bottom navigation bar on phones and small tablets. Use 3–5 top-level
destinations so the same set works in both layouts. Labels are always visible;
keep them short and meaningful. This is page navigation, not a tab list or
application-command menu.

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
  {/* Page content; do not nest another main element. */}
</NavigationRailLayout>;
```

`NavigationRailLayout` owns a viewport-height grid and renders a native `main`
for its children. The content and navigation scroll independently. The grid
reserves navigation's actual size rather than relying on fixed positioning,
duplicated padding, or JavaScript height measurement. Long labels, text scaling,
safe-area padding, and the final page action therefore don't overlap.
`contentProps` forwards main attributes/ref; its default `tabIndex={0}` makes
the scrolling content keyboard-accessible across browsers. Use `contentProps.id`
for a skip-link target. The outer layout forwards div attributes/ref.

The shared `--phone` and `--tablet-small` media queries use bottom navigation
through 904px. From 905px, the rail occupies the leading column instead. Logical grid
placement follows RTL. Navigation stays first in DOM/Tab order at both sizes,
and resizing neither duplicates nor remounts destinations. The wrapper must
receive `NavigationRail` directly through `navigation`.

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
  on-surface-variant. The project keeps beveled corners.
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

There is no expanded drawer, hamburger menu, FAB slot, badge API, or automatic
route-content focus management. Those are separate interactions; applications
remain responsible for route titles and focus after navigation.

Storybook's **Components / Navigation Rail** includes a responsive application
shell, five destinations, long labels, and an unavailable destination.
Shared styles load through the central stylesheet.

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
