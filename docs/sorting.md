# Sorting controls

`SortModal` provides an anchored, non-modal sort popover with a field picker
and an order button group. It is controlled: the consumer owns the current
selection, applies the sort, and decides whether and how to persist it.

Each option has a unique, non-empty `value`, a label, an optional icon, a
`defaultOrder`, and optionally labels and icons for both `asc` and `desc`.
Omit `order` for a fixed ordering such as search relevance; no direction
buttons are shown. The
selected option's icon is also shown in the field when supplied.
Changing the field calls `onChange` with its default order; changing the order
keeps the field. The supplied `sortBy` must match an option. The labels for
the trigger, picker and order group are supplied by the consumer.

```tsx
import { SortModal } from "#/shared/components/sort-modal";
import type { SortOption, SortSelection } from "#/shared/components/sort-modal";

type Field = "name" | "created";

const options: ReadonlyArray<SortOption<Field>> = [
  {
    value: "name",
    label: "Name",
    defaultOrder: "asc",
    order: { asc: { label: "A-Z" }, desc: { label: "Z-A" } },
  },
  {
    value: "created",
    label: "Created",
    defaultOrder: "desc",
    order: { asc: { label: "Oldest" }, desc: { label: "Newest" } },
  },
];

interface ItemSortProps {
  selection: SortSelection<Field>;
  onChange: (selection: SortSelection<Field>) => void;
}

function ItemSort({ selection, onChange }: ItemSortProps) {
  return (
    <SortModal
      label="Sort items"
      sortByLabel="Sort by"
      orderLabel="Sort order"
      options={options}
      {...selection}
      onChange={onChange}
    />
  );
}
```

The popover uses `MenuSheet`, including its positioning and dismissal
fallbacks. It stays open as selections change. Route consumers can use
`sortParamsEntries` and own their navigation and defaults independently.
The popover's controls load when the user reaches for the trigger, or once the
page is idle; see [Initial load](initial-load.md#load-popups-on-demand).
`SortControls`, from `#/shared/components/sort-controls`, exposes the same field,
order and optional grouping controls without a trigger or popover. It takes the same props except `label` and
`modified`; use it inside an existing surface such as Explore's filter drawer.

## Independent grouping

The optional `grouping` prop adds a **Group by** picker with its own `label`,
`value`, `options` and `onChange`. Its values are independent of sort fields.
Changing grouping never calls the sorting callback. Consumers without grouping,
such as the admin user list, omit the prop.

Explore, Search and My Sets offer **None**, **Profile**, **Designer**, **Vendor**,
**Group-buy month**, **IC month**, **Month added** and **Month updated**. Picking a different sort field resets grouping to its default:
Profile for Name, Designer for Designer, Vendor for Vendor, the matching month for a date field,
Group-buy month for Group-buy end, and None for Best match.
After that, grouping can be overridden independently, including when sorting by
Best match. Changing only sort direction preserves the grouping selection.

The shared [catalogue query](catalogue-results.md) orders groups before paging,
in the selected direction, then applies the selected sort within each group.
Each group remains contiguous across pages. Group-buy dates with
year or quarter precision retain those less-specific headings, and missing dates
use **No date**, ordered last in either direction.

Designer grouping repeats a collaborative keyset in each of its designers'
groups. The first displayed occurrence alone owns its whole-card sort and tab
transition name. Detail navigation instead uses the activated occurrence, including
keyboard activation, and Back returns to that copy. Summary counts still count
distinct keysets, not repeated cards. Every keyset must have at least one designer;
see [Designer membership](data-authorization.md#designer-membership).

Sorting by Designer orders sets by their alphabetically first designer,
case-insensitively, with set name and ID as tie-breakers. Search applies this
order before paging. When also grouped by Designer, headings are
alphabetical in the chosen direction. Every occurrence retains the full
designer sort key, including collaborations whose first designer is in another group.

Sorting by Vendor follows the same first-member rule using distinct listing
vendors. Vendor grouping repeats sets once per vendor, not once per listing.
Sets without listings use **No vendor** and remain last in either direction.
Vendor sorting defaults to A–Z; set name and ID break ties.

Sorting by Group-buy end orders sets by their end date, defaulting to oldest
first. Sets without an end date remain last in either direction, and ID
breaks ties. It groups by Group-buy month by default, so sets are ordered by
end date within each launch month.

Sorting by Date added or Last updated defaults to newest first. While either is
the sort, cards and list items show that date in place of the group buy or
interest check. Its days and months are in UTC. Last updated follows
[`updated_at`](data-authorization.md#keyset-update-times), so it includes small edits.

All three routes persist grouping in `groupBy`, with values `none`, `profile`,
`designer`, `vendor`, `gb_launch`, `ic_date`, `created_at` and `updated_at`. When absent, it uses the current sort's default.
Search and My Sets' existing `grouped=false` links are read as `groupBy=none`, while `grouped=true`
retains the default. An explicit `groupBy` takes precedence.

Explore stores `sortBy`, `sortDir` and `groupBy` directly in the URL and
preserves explicit values across its view tabs. Missing sort values use the
current tab's defaults:

| Tabs                     | Sort             | Direction    | Grouping        |
| ------------------------ | ---------------- | ------------ | --------------- |
| Calendar, Live, Timeline | Group-buy launch | Oldest first | Group-buy month |
| Previous                 | Group-buy launch | Newest first | Group-buy month |
| IC                       | IC date          | Newest first | IC month        |
| Archive                  | Name             | A–Z          | Profile         |

Values matching the current tab's sort defaults are omitted when changing
the sort. Tabs without explicit overrides adopt their own defaults. Selecting
the tab's default sort field also uses its default direction. Other fields use
their normal direction default when `sortDir` is absent, so a Name, Designer or Vendor
override remains A–Z across tabs. Changing the sort field
resets grouping to the field's default; changing direction preserves an explicit
grouping choice. Changes replace the current history entry without scrolling
or closing the drawer.

The filter button shows a dot badge, with an accessible description, when
the resolved sort field, direction or grouping differs from the current tab's
defaults, or a profile filter is active. Explicit URL sort values equal to
those defaults do not show a badge.
**Reset** beside the Sort heading clears all three overrides, preserving unrelated query parameters
and leaving the drawer open. It is disabled while the selection is at its defaults.
The route-specific `ExploreFilterDrawer` component owns the open-state wiring
and loads its content, `ExploreFilterControls`, on demand; the route owns URL state and reset navigation.

Explore applies sorting and grouping to the paginated catalogue query. Its
profile filter is independent of the sort reset and survives tab changes.
