# Search bar

`SearchBar` is a standalone Material 3 Expressive-style search input. It does
not open a search view, provide suggestions or perform searches.

```tsx
import { SearchBar } from "#/shared/components/search/search-bar";

const [query, setQuery] = useState("");

<search>
  <form action="/search" method="get">
    <SearchBar
      label="Search keycap sets"
      name="query"
      value={query}
      onChange={(event) => setQuery(event.currentTarget.value)}
    />
    <button type="submit">Search</button>
  </form>
</search>;
```

The required `label` names the native search input and also supplies the
placeholder unless `placeholder` is provided. The input is controlled:
`value` and `onChange` are required. `name`, `form`, constraints and `ref`
apply to the native input.
The optional `trailing` slot accepts actions such as labelled icon buttons.
An explicitly disabled input makes that slot inert; a disabled fieldset
also disables native buttons in the slot.
Set `loading` to replace the leading search icon with an accessible,
indeterminate progress indicator without affecting input interaction.

The bar uses a 56px default minimum height, the surface-container-high role,
body-large input text and a full corner shape. The leading icon uses `on-surface`
and trailing icons use `on-surface-variant`. The bar follows the
density preference and follows the requested app-bar sizing: it fills available widths below
312px, then remains 312px wide until half the available width is larger.
Placement and surrounding margins belong to the caller.
Keyboard focus has a visible outline, including in forced-colours mode.
Browser-provided clearing is hidden in favour of a labelled clear icon button.
It appears for non-empty, editable inputs, emits the normal input change event,
and returns focus to the input without submitting or resetting other fields.
Disabled fields (including disabled fieldsets) cannot be cleared.
The custom clear action fades, scales and resizes in and out using the fast motion springs,
without animation when reduced motion is requested. Browsers without
`@starting-style` skip the entry animation on initial render.
An autofilled input tints the whole bar, as in a [text field](text-fields.md).
Hover and disabled colour changes use the fast effects spring; reduced motion
removes the transition.

Storybook includes an example against the raised app bar's surface colour.

## Search suggestions

`SearchSuggestions` combines the search bar with caller-provided suggestions.
It opens on focus, shows an ordinary action list, and closes on selection,
Escape, or focus/pointer interaction outside. Arrow Down moves from the input
to the list; its actions support arrow keys, Home and End. Selection updates the
input, invokes its `onChange`, restores input focus and calls `onSelect`.
Suggestions are filtered by a case-insensitive, accent-insensitive substring
of the input, ignoring surrounding whitespace, as in `AutocompleteField`.
The caller owns submission and any history persistence.

The search route keeps its query in `?query=` and stores up to eight recent,
non-empty searches in browser local storage. Enter, selecting a suggestion, or
pausing for two seconds saves a search; matching entries are moved to the
front. History stays on the device and can be removed from the suggestions.
Direct links and browser navigation restore the query without saving it.
The results page searches the catalogue as the query changes; the suggestion
panel contains recent searches only. The search icon shows progress while the
current catalogue results are being fetched, and stays visible for at least
500 ms to avoid a distracting flash.
Results update as soon as they are ready.
Signed-in users' hidden sets are excluded before pagination. Search initially
shows up to 24 group occurrences and loads more near the end of the results,
with a manual load-more button and retry feedback. Hidden sets
remain available in My Sets and on their direct detail pages; unhiding them
restores them to search. Search results are cached separately for each account.
Explore applies the same hidden-set exclusion. All three pages use the shared
[catalogue results](catalogue-results.md) query, with grouping and sorting
applied by the database before pagination.

```tsx
import { SearchSuggestions } from "#/shared/components/search/search-suggestions";

<SearchSuggestions
  label="Search keycap sets"
  suggestions={[{ value: "Peach" }, { value: "Botanical" }]}
  onSelect={(suggestion) => search(suggestion.value)}
  onRemove={(suggestion) => removeSuggestion(suggestion.value)}
/>;
```

Suggestions have unique `value` strings and may include a decorative `icon`.
Each suggestion has an independent remove action unless `removable` is `false`.
`onRemove` requests removal; the caller updates the suggestions. Focus returns to the input and the panel
stays open.
Set `suggestionsLabel` to label the first group and supply additional
`suggestionGroups` with distinct labels when needed. Empty groups are hidden
and arrow keys move between their actions.
Optional children appear after the suggestions. They can be nodes or a function
receiving the current input text, allowing callers to filter their own content:

```tsx
import { MenuGroup } from "#/shared/components/menu";
import { SearchSuggestions } from "#/shared/components/search/search-suggestions";

<SearchSuggestions
  label="Search keycap sets"
  suggestions={recentSearches}
  onSelect={(suggestion) => search(suggestion.value)}
  onRemove={(suggestion) => removeSuggestion(suggestion.value)}
>
  {(query) => (
    <MenuGroup label="Designers">
      <MatchingDesigners query={query} />
    </MenuGroup>
  )}
</SearchSuggestions>;
```

The built-in suggestions form one `MenuGroup`; children can use `MenuGroup`
to create further gap-separated groups, or supply other content. Children own
their presentation and interactions. If there are no matching suggestions and
the children are absent or return `null`, the panel stays closed.
The input accepts `SearchBar` props, including the required `value` and
`onChange`; the owner must apply the `onChange` value. Disabled and
read-only inputs do not open the panel.

The panel docks beneath the bar on larger screens, using the shared anchored
popover positioning and fallback. At widths up to 904px it fills the viewport
between the nearest app-bar `header` and the bottom navigation in
`NavigationRailLayout`; without those containers it fills from the bar to the
bottom of the viewport. It tracks resizing and scrolling. Keep the search
control inside the app bar and the layout when those boundaries are needed.

The search components live under `src/shared/components/search`. Replace imports
from `#/shared/components/search-bar` with
`#/shared/components/search/search-bar` after the move.

## References

- [Material search specifications](https://m3.material.io/components/search/specs)
- [Material search guidelines](https://m3.material.io/components/search/guidelines)
- [Kyra Labs search reference](https://m3e.kyralabs.dev/components/search/)
