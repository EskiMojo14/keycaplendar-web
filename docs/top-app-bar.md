# Top app bar

`TopAppBar` is a small Material-style bar for a screen title and optional
navigation and actions. It stays at the top of its nearest scrolling container.

```tsx
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";

<TopAppBar
  title="Calendar"
  subtitle="Upcoming sets"
  navigation={
    <IconButton
      tooltip="Go back"
      color="standard"
      icon={<MdSymbol>arrow_back</MdSymbol>}
      onClick={goBack}
    />
  }
  actions={
    <IconButton
      tooltip="Search"
      color="standard"
      icon={<MdSymbol>search</MdSymbol>}
      onClick={openSearch}
    />
  }
/>;
```

The optional `title` accepts inline content and is an `h1` by default.
Set `headingLevel` from 1 to 6 to fit the document outline. A `search` slot
accepts a search control in the title row, after navigation and any title and
before actions. Without a title, the search slot is centred across the bar
when space permits; on narrower bars it uses the space available beside the
controls. The search row uses 4px outer padding, at least 8px between the
search control and adjacent actions, and space for 48px icon-button targets.
Its default height is 64px; larger density settings may increase it. When
omitting the title, provide an appropriate page heading elsewhere. `navigation` and
`actions` are optional slots for existing buttons or links; icon-only controls
need accessible names. The optional `subtitle` appears below the title and
uses the label-medium and on-surface-variant tokens. The header forwards native attributes, `className`, and
`ref`. Controls retain normal Tab navigation; this page header is not a
composite ARIA toolbar.

Pass an existing horizontal `TabList` or `TabNav` to the optional `tabs` slot to
place it beneath the title row inside the sticky bar. For local tabs, wrap the
bar and panels in the same `Tabs` provider; keep the panels outside the bar.
For route navigation, use `TabNav` and link tabs as described in
[Tabs](tabs.md). The slot preserves each component's selection, keyboard,
overflow, and accessibility behavior.

```tsx
import { Tab, TabList, TabPanel, Tabs } from "#/shared/components/tabs";
import { TopAppBar } from "#/shared/components/top-app-bar";

<Tabs defaultValue="upcoming">
  <TopAppBar
    title="Calendar"
    tabs={
      <TabList aria-label="Calendar views">
        <Tab value="upcoming">Upcoming</Tab>
        <Tab value="live">Live</Tab>
      </TabList>
    }
  />
  <TabPanel value="upcoming">Upcoming releases</TabPanel>
  <TabPanel value="live">Live releases</TabPanel>
</Tabs>;
```

The bar has a 64px minimum height and title-large typography. Its background
transitions between surface at the top of the scroll region and
surface-container once the region scrolls, using the fast effects spring.
It listens to the nearest scrolling ancestor so the transition also runs when
scrolling jumps directly to a new position.
Long titles and controls wrap rather than being clipped. Branded bars using
`Wordmark` instead keep one row: when the logo, wordmark and controls do not fit,
only the wordmark text is hidden. The logo and every control remain visible.
`Wordmark` measures the actual available space and the logo and text widths,
including font changes, rather than relying on a viewport breakpoint. Hidden
text remains measurable so it reappears when space becomes available. The logo
always supplies the accessible brand name; the visual text is hidden from
assistive technology to avoid repetition.
Server-rendered branding starts logo-only until the client measures the available space.
Sticky positioning
uses the nearest scrolling ancestor and remains bounded by the containing
block; place the bar inside the region that scrolls and ensure its parent spans
the content. Set the scrolling container's `scroll-padding-block-start` to at
least the bar's height so focused content is not hidden underneath it. The bar
does not create its own scroll region, collapse on scroll, or manage an
overflow menu.

## Application shell

The root layout renders the app bar before the main landmark, in the same
scrolling region as the content and footer. Routes supply `staticData.appBar`
with optional `title`, `navigation`, `search`, `actions`, and `tabs` React nodes
and an optional `subtitle`. Set `updatesLink` on top-level pages to show a link to
[Updates](updates.md) between the route's actions and the account button. Leave
it off pages for a single task or item, such as keyset details and the editor. Pass JSX directly or use components that can use hooks and
render multiple controls; provide accessible names for icon-only buttons.
The shell places the account button, labelled Settings, after the route's
actions, at the trailing edge. Its menu offers Preferences in every account
state, alongside Sign in for signed-out visitors, or the account's name, email
and actions for signed-in users. While the account loads, the menu offers only
Preferences. Signed-in users see their avatar on the button; otherwise it
shows `settings_account_box`. One `AccountMenu` serves every state, so the
Preferences dialog stays open, and focus can return to the button, when the
account changes. Application app-bar icon actions use labelled tooltips placed
below the bar. Explore provides a Sort and filter action before the account
button, opening a drawer with sorting, grouping and filtering controls. Search
and My Sets provide a Sort action that opens a popover with sorting and
grouping controls. See [Sorting controls](sorting.md).
The deepest matched route with app-bar data takes precedence; routes without it
inherit from their nearest matching ancestor. If none provides data, or the
router reports an error or not-found match, no bar is rendered. The shell
measures the bar as it resizes and reserves that height as scroll padding,
keeping focused content visible below it.
If a route throws during rendering, the root error fallback hides the bar
until the page recovers, leaving the error heading visible and focusable.

```tsx
export const Route = createFileRoute("/example")({
  staticData: {
    appBar: {
      title: "Example",
      navigation: <ExampleNavigation />,
      actions: <ExampleActions />,
      tabs: <ExampleTabs />,
    },
  },
  component: ExamplePage,
});
```

For route tabs, the tabs node and the route's `TabPanels` use the same
stable `panelId` so navigation retains its directional transitions. Explore,
My Sets, and Statistics provide their existing navigation this way.
Explore and keyset details use the shared `Wordmark` in the title slot for the
KeycapLendar logo and wordmark. Keyset details keep the keyset name in the page
content and a back control in the app bar that returns through
app history, or goes to Explore when opened directly. Their app bar uses the
keyset palette; the preferences dialog keeps the user's palette. The shell
keeps the same app bar mounted while the palette and route content change.
The search route places `SearchSuggestions` in the search slot. It updates
catalogue results as the query changes and offers recent searches; the
introductory empty state supplies the page heading. See
[Search suggestions](search-bar.md#search-suggestions).

Storybook's **Components / Top app bar** shows the bar in a scrolling region,
including title-only, long-title, search with and without navigation, and tab examples.

## References

- [Material Design top app bars](https://m3.material.io/components/top-app-bar/overview)
- [AndroidX small app bar tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/AppBarSmallTokens.kt)
- [Kyra Labs top app bars](https://m3e.kyralabs.dev/components/top-app-bar/)
