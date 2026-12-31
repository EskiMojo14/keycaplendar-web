# Data tables

A data table shows exact values in rows and columns, such as the figures behind
a chart. It renders a semantic `<table>` and uses
[TanStack Table](https://tanstack.com/table) for column definitions and sorting.

MD3 has no data table component. This one adapts the
[Material Design 2 data table](https://m2.material.io/components/data-tables)
to MD3 tokens and the app's shapes.

## Using data tables

Define columns at module scope with `createDataTableColumnHelper`, and pass
them with the rows to `DataTable`. Keep `data` stable between meaningful
changes, so the sorted row model isn't rebuilt on every render.

```tsx
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";

const helper = createDataTableColumnHelper<ProfileRow>();
const columns = helper.columns([
  helper.accessor("profile", { header: copy.profile, sortFn: "collated" }),
  helper.accessor("sets", {
    header: copy.sets,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
]);

<DataTable caption={copy.caption} data={rows} columns={columns} />;
```

- **Caption:** every table needs one, because it names the table and its
  scroll region. Pass `hideCaption` when a visible heading nearby already says
  the same thing. The caption's text stays in view when a wide table scrolls
  sideways.
- **Numeric columns:** set `meta: { numeric: true }`. The column, header
  included, aligns to the end and uses tabular figures. Format values in
  `cell` with `en-GB` formatters.
- **Sorting:** every column with an accessor is sortable. Use the `collated`
  sort function for text, which is locale-aware and orders numbers naturally,
  and `basic` for numbers. Give counts and other "largest first" measures
  `sortDescFirst: true`. Pass `options={{ enableSorting: false }}` for a table
  that shouldn't sort, or set `enableSorting: false` on one column.
- **Initial sort and other table options:** pass `options`, such as
  `{ initialState: { sorting: [{ id: "sets", desc: true }] } }`.
- **Empty tables:** the table shows an [empty state](empty-states.md) titled
  "No data" in place of rows, with a level 3 heading. Pass your own
  `EmptyState` as `empty` for a more specific message or a heading level that
  fits the page outline.
- **Long tables:** pass `pageSize` to split the rows into pages, or pass
  `stickyHeader` and set `--md-comp-data-table-max-block-size` in the table's `style`
  to keep the header visible while the rows scroll. Grouped header rows stack,
  so each group stays above its columns.
- **Pages:** `pageSize` takes one of the rows-per-page choices in
  `dataTablePageSizes` (10, 25, 50 or 100). The table owns the current page and
  page size. A footer shows the visible range, a rows-per-page menu and buttons
  for the first, previous, next and last pages. It appears only when there are
  more rows than the smallest choice. Sorting returns to the first page, and a
  new page size keeps the first visible row in view. Changing the `pageSize`
  prop replaces the size the reader chose. New data also returns to the first
  page; pass `options={{ autoResetPageIndex: false }}` to keep the reader's page,
  or the last page if there are now fewer.
- **Grouped columns:** use the column helper's `group` to put a shared header
  above related columns. The group's label centres over its columns, with a
  rule beneath it spanning them, and its header has `scope="colgroup"` so
  screen readers announce it with each column. Columns outside a group leave
  the space above their header empty. When a group is wider than the table,
  its label stays in view while any of its columns are, stopping beside any
  pinned columns.
- **Pinned columns:** set `meta: { pin: "start" }` on the first column or
  `meta: { pin: "end" }` on the last to keep it in view while the columns
  between scroll sideways, such as a row's name and its total. A rule
  separates each pinned column from those scrolling beneath it. Pin only the
  outermost column on each side, and don't pin the first column of a table
  with row selection, whose checkboxes come first.
- **Row selection:** pass `selection` with the chosen row IDs, a change
  handler and a label for each row's checkbox. Each row starts with a
  checkbox, and selected rows take an 8% `primary` tint. The header checkbox
  chooses every row, across all pages, when none are chosen, and otherwise
  clears the choice; it shows a mixed state while only some are chosen. Pass
  `options.getRowId` so IDs stay stable as the data changes. The caller owns
  what a choice means, such as filtering other content.
- **Container colour:** the table fills with `surface`. Set
  `--md-comp-data-table-container-color` in its `style` or class to match a
  different surface, such as a card's.
- **Tables that fill a card:** also set `--md-comp-data-table-outline-width` to
  `0` and `--md-comp-data-table-container-shape` to `--md-sys-shape-none`, so
  the card is the only visible container. See
  [Component tokens](component-tokens.md).

Wide tables scroll sideways rather than squeezing their columns. The scroller
is focusable, so keyboard users can scroll it.

## Row crossfade

The rows crossfade when sorting, the page or the page size changes. View
transitions can't be scoped to a `<tbody>`, and scoping one to the whole table
would freeze the header's sort icon. Instead, `crossfadeRows` clones the table
into an inert, `aria-hidden` layer over it, with the clone's header and caption
hidden, applies the change, then fades the clone out and the live rows in. The
live header keeps animating throughout. Browsers that don't support the
spring's `linear()` easing change the rows without a fade.

## Accessibility

Sortable headers follow the WAI-ARIA sortable table pattern. Each sortable
header contains a native button named by the column's label, and the sorted
header sets `aria-sort`. The sort icon is decorative.

The page controls sit in a `nav` named "Table pages", outside the scroller, so
they stay in view when a wide table scrolls sideways. The visible range is an
`output`, announced when the page changes. The rows-per-page menu uses
[selectable menu items](menus.md#selectable-items). Page buttons that can't go
further use `aria-disabled`, so a button keeps focus when it reaches the first
or last page.

Row checkboxes are named by the caller's `label`, such as "Select GMK", and
the header checkbox by `allLabel`. The rows don't take `aria-selected`, which
only applies to grids; the checkboxes carry the state.

## React Compiler

`DataTable` owns its TanStack Table instance and its sorting and pagination
state, so it can crossfade the rows when either changes. The instance's value
changes when that state does, so reads in `DataTable` stay current. Header cells receive their
sort state as props rather than reading it from stable `header` objects, which
React Compiler could otherwise cache. Follow TanStack's
[React Compiler guide](https://tanstack.com/table/latest/docs/framework/react/guide/react-compiler)
when adding features that read other table state.

## Adaptations from MD2

The MD2 measurements carry over: 52px rows, 56px header rows, 16px cell
padding, end-aligned numeric columns, and a sort arrow placed after text
labels and before numeric ones. The rest follows MD3:

- **Colour:** the outline and row dividers use `outline-variant`, headers use
  `on-surface-variant`, and cells use `on-surface`.
- **Typography:** headers use `title-small` and cells use `body-medium`. A
  sorted header switches to emphasised `title-small` and `on-surface`, through
  [`WillEmphasize`](selection-typography.md).
- **Shape:** the table uses the medium corner. Sort buttons are pill-shaped,
  with MD3 hover, focus and pressed state layers.
- **Rows:** rows aren't interactive, so they have no hover state. Selection
  uses the row's checkbox rather than clicking the row.
- **Sort icon:** it fades in on hover or focus, stays visible while sorted, and
  turns on the default spatial spring when the direction changes.
- **Row changes:** the rows crossfade on the default effects spring when the
  sort or page changes. Fades aren't spatial motion, so they still run when
  reduced motion is requested.
- **Pagination:** the footer follows MD2's layout, end-aligned below the rows,
  with `body-small` text in `on-surface-variant`, a text button for the
  rows-per-page menu and standard icon buttons.
- **Density:** row heights follow the [density](density.md) preference.

Fixed column widths from MD2 aren't implemented yet.
