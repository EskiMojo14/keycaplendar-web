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
