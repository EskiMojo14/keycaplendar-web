# Tabs

Use `Tabs`, `TabList`, `Tab`, and `TabPanel` from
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
  <TabPanel value="calendar">Upcoming releases</TabPanel>
  <TabPanel value="live">Open group buys</TabPanel>
</Tabs>
```

Provide either `defaultValue` for uncontrolled selection or `value` with
`onValueChange` for controlled selection. Values must be unique within a group.
Keep tabs as direct children of `TabList`; give every tab a corresponding panel.
The component generates group-specific tab/panel IDs and accessible
relationships. Inactive panels remain mounted but are hidden, preserving forms
and other local state. Initial selection and hidden state render on the server.

Label each list with `aria-label` or `aria-labelledby`. Arrow keys select and
focus available tabs, wrap at either end, and respect RTL. Home/End reach the
first/last available tab. Tab exits the list into the selected panel by default;
set `TabPanel tabIndex={-1}` when its content already starts with a focusable
control. Disabled,
`aria-disabled`, hidden, and inert tabs are skipped; disabled activation and
cancelled click handlers do not change selection. Consumer key handlers can
cancel the list's keyboard behavior.

`TabList orientation="vertical"` uses Up/Down instead of Left/Right. Its
placement beside panels is the consumer's layout responsibility. Selection
follows focus, so use this widget for content that can switch immediately,
not navigation or expensive side effects. Existing roving-focus handling is
adapted from upstream rather than adding a focusgroup polyfill.

## Route navigation

```tsx
<TabNav aria-label="Explore views">
  <InternalLinkTab to="/{-$tab}" params={{ tab: "calendar" }}>
    Calendar
  </InternalLinkTab>
  <InternalLinkTab to="/{-$tab}" params={{ tab: "live" }}>
    Live
  </InternalLinkTab>
</TabNav>
```

`InternalLinkTab` uses TanStack Router's typed `createLink` integration and its
`aria-current="page"` state. It accepts the normal router link props, including
`activeOptions`, `resetScroll`, and `viewTransition`. `ExternalLinkTab` accepts
native anchor props; supply `aria-current="page"` for the current destination.
Both accept an optional decorative `icon` and disabled states consistent with
our other link components.

These are ordinary links with normal Tab/Enter, modified-click, and context-menu
behavior, not a roving-focus tablist. Render route content in the existing
page/main layout; no link-panel component or tab-specific global transition is
needed. The application's global navigation transition remains authoritative.

## Appearance

`Tabs` and `TabNav` accept `variant="primary"` (default) or `"secondary"`.
Primary tabs stack optional 24px icons above labels and use a 3px content-width
indicator. Secondary tabs put icons beside labels with a 2px full-tab indicator.
Vertical lists use a static inline-end indicator.

Tabs fill the available width by default. `responsive` switches horizontal
tabs to content width from the shared 905px large-tablet breakpoint. Narrow
lists scroll rather than wrapping. Native thin scrollbars preserve an overflow
affordance; keyboard and programmatic selection reveal the selected local tab.
Revealing an item scrolls only its list, without moving the page or changing
the browser's sequential-focus starting point.
`TabNav` also accepts `orientation="vertical"`.

Styles load through the shared head-linked stylesheet. Typography always pairs
title-small with its tracking token. Shared density offsets preserve at least
48px interaction targets. The existing ripple supplies press feedback; effects
and moving horizontal indicators use spring tokens only when motion is allowed.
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
