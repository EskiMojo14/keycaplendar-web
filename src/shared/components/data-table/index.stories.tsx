import { materialShape } from "@kyralabs/m3e-shapes";
import { useState } from "react";
import { expect } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DataTable } from ".";
import { createDataTableColumnHelper } from "./table";

import "./index.css";

interface ProfileRow {
  profile: string;
  sets: number;
  medianDays: number;
  shipped: number;
}

const rows: Array<ProfileRow> = [
  { profile: "GMK", sets: 412, medianDays: 31, shipped: 0.82 },
  { profile: "KAT", sets: 96, medianDays: 28, shipped: 0.74 },
  { profile: "SA", sets: 58, medianDays: 30, shipped: 0.69 },
  { profile: "Cherry", sets: 143, medianDays: 21, shipped: 0.88 },
  { profile: "MT3", sets: 37, medianDays: 35, shipped: 0.61 },
  { profile: "DSA", sets: 24, medianDays: 27, shipped: 0.9 },
];

const laterRows: Array<ProfileRow> = [
  { profile: "GMK", sets: 430, medianDays: 30, shipped: 0.84 },
  { profile: "KAT", sets: 101, medianDays: 28, shipped: 0.75 },
  { profile: "XDA", sets: 12, medianDays: 24, shipped: 0.5 },
];

const integer = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", { style: "percent" });
const helper = createDataTableColumnHelper<ProfileRow>();
const columns = helper.columns([
  helper.accessor("profile", { header: "Profile", sortFn: "collated" }),
  helper.accessor("sets", {
    header: "Sets",
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  helper.accessor("medianDays", {
    header: "Median GB length (days)",
    sortFn: "basic",
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  helper.accessor("shipped", {
    header: "Shipped",
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => percent.format(info.getValue()),
  }),
]);

const groupedColumns = helper.columns([
  helper.accessor("profile", { header: "Profile", sortFn: "collated" }),
  helper.group({
    header: "Group buys",
    columns: helper.columns([
      helper.accessor("sets", { header: "Sets", sortFn: "basic", meta: { numeric: true } }),
      helper.accessor("medianDays", {
        header: "Median length (days)",
        sortFn: "basic",
        meta: { numeric: true },
      }),
    ]),
  }),
]);

const pinnedColumns = helper.columns([
  helper.accessor("profile", { header: "Profile", sortFn: "collated", meta: { pin: "start" } }),
  helper.group({
    header: "Group buys",
    columns: helper.columns([
      helper.accessor("sets", { header: "Sets", sortFn: "basic", meta: { numeric: true } }),
      helper.accessor("medianDays", {
        header: "Median GB length (days)",
        sortFn: "basic",
        meta: { numeric: true },
      }),
    ]),
  }),
  helper.accessor("shipped", {
    header: "Shipped",
    sortFn: "basic",
    meta: { numeric: true, pin: "end" },
    cell: (info) => percent.format(info.getValue()),
  }),
]);

const manyRows: Array<ProfileRow> = Array.from({ length: 40 }, (_, index) => ({
  profile: `Profile ${index + 1}`,
  sets: (index * 37) % 211,
  medianDays: 14 + ((index * 11) % 30),
  shipped: ((index * 13) % 100) / 100,
}));

const meta = preview.meta({
  title: "Components/Data table",
  component: DataTable<ProfileRow>,
  args: {
    caption: "Sets by profile",
    hideCaption: false,
    stickyHeader: false,
    data: rows,
    columns,
  },
  argTypes: {
    data: { table: { disable: true } },
    columns: { table: { disable: true } },
    options: { table: { disable: true } },
    empty: { control: false },
    pageSize: { control: "select", options: [undefined, 10, 25, 50, 100] },
  },
  parameters: {
    controls: { include: ["caption", "hideCaption", "stickyHeader", "pageSize", "empty"] },
  },
  decorators: [(Story) => <div style={{ inlineSize: "min(720px, 100%)" }}>{Story()}</div>],
});

function profileColumn(table: HTMLElement) {
  return Array.from(
    table.querySelectorAll<HTMLTableRowElement>("tbody tr"),
    (row) => row.cells[0]?.textContent,
  );
}

export const Sortable = meta.story({
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByRole("table", { name: "Sets by profile" });
    const setsHeader = canvas.getByRole("columnheader", { name: "Sets" });
    await expect(setsHeader).not.toHaveAttribute("aria-sort");

    // Counts start with the largest, as readers usually want them.
    await userEvent.click(canvas.getByRole("button", { name: "Sets" }));
    await expect(setsHeader).toHaveAttribute("aria-sort", "descending");
    await expect(profileColumn(table)).toEqual(["GMK", "Cherry", "KAT", "SA", "MT3", "DSA"]);

    await userEvent.click(canvas.getByRole("button", { name: "Sets" }));
    await expect(setsHeader).toHaveAttribute("aria-sort", "ascending");
    await expect(profileColumn(table)).toEqual(["DSA", "MT3", "SA", "KAT", "Cherry", "GMK"]);

    await userEvent.click(canvas.getByRole("button", { name: "Profile" }));
    await expect(setsHeader).not.toHaveAttribute("aria-sort");
    await expect(canvas.getByRole("columnheader", { name: "Profile" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await expect(profileColumn(table)).toEqual(["Cherry", "DSA", "GMK", "KAT", "MT3", "SA"]);
  },
});

export const Sorted = meta.story({
  args: { options: { initialState: { sorting: [{ id: "shipped", desc: true }] } } },
});

export const NotSortable = meta.story({
  args: { options: { enableSorting: false } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
});

export const GroupedColumns = meta.story({
  args: { columns: groupedColumns },
  play: async ({ canvas }) => {
    // The space above an ungrouped column doesn't repeat its header.
    await expect(canvas.getAllByRole("columnheader", { name: "Profile" })).toHaveLength(1);
    await expect(canvas.getAllByRole("button", { name: "Profile" })).toHaveLength(1);
  },
});

export const ChangingData = meta.story({
  args: { options: { initialState: { sorting: [{ id: "sets", desc: true }] } } },
  parameters: { controls: { disable: true } },
  render: function Render(args) {
    const [later, setLater] = useState(false);
    return (
      <div style={{ display: "grid", gap: 16, justifyItems: "start" }}>
        <Button color="tonal" onClick={() => setLater(true)}>
          Load later figures
        </Button>
        <DataTable {...args} data={later ? laterRows : rows} />
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByRole("table", { name: "Sets by profile" });
    await userEvent.click(canvas.getByRole("button", { name: "Load later figures" }));
    // New data keeps the chosen sort.
    await expect(profileColumn(table)).toEqual(["GMK", "KAT", "XDA"]);
    await expect(canvas.getByRole("cell", { name: "430" })).toBeVisible();
  },
});

export const HiddenCaption = meta.story({ args: { hideCaption: true } });

export const Empty = meta.story({ args: { data: [] } });

export const EmptyWithMessage = meta.story({
  args: {
    data: [],
    empty: (
      <EmptyState
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        backdrop={materialShape("Cookie4Sided")}
        title="No sets match these filters"
        supporting="Try a wider time window or fewer filters."
        headingLevel={3}
      />
    ),
  },
});

export const StickyHeader = meta.story({
  args: { data: manyRows, stickyHeader: true, style: { "--data-table-max-block-size": "360px" } },
});

/** Grouped header rows stack while the body scrolls beneath them. */
export const StickyGroupedHeader = meta.story({
  args: {
    columns: groupedColumns,
    data: manyRows,
    stickyHeader: true,
    style: { "--data-table-max-block-size": "360px" },
  },
});

/** The first and last columns stay in view while the ones between scroll sideways. */
export const PinnedColumns = meta.story({
  args: {
    columns: pinnedColumns,
    data: manyRows,
    stickyHeader: true,
    style: { "--data-table-max-block-size": "360px" },
  },
  decorators: [(Story) => <div style={{ inlineSize: "360px" }}>{Story()}</div>],
});

export const Narrow = meta.story({
  decorators: [(Story) => <div style={{ inlineSize: "320px" }}>{Story()}</div>],
});

export const Dense = meta.story({
  decorators: [(Story) => <div data-density="small">{Story()}</div>],
});

export const Paginated = meta.story({
  args: { data: manyRows, pageSize: 10 },
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByRole("table", { name: "Sets by profile" });
    const pages = canvas.getByRole("navigation", { name: "Table pages" });
    await expect(pages).toHaveTextContent("1–10 of 40");
    await expect(canvas.getByRole("button", { name: "Previous page" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    await userEvent.click(canvas.getByRole("button", { name: "Next page" }));
    await expect(pages).toHaveTextContent("11–20 of 40");
    await expect(profileColumn(table)[0]).toBe("Profile 11");

    const lastPage = canvas.getByRole("button", { name: "Last page" });
    await userEvent.click(lastPage);
    await expect(pages).toHaveTextContent("31–40 of 40");
    await expect(lastPage).toHaveAttribute("aria-disabled", "true");
    // Keyboard users keep their place at either end.
    await expect(lastPage).toHaveFocus();

    // A new order starts from its first page.
    await userEvent.click(canvas.getByRole("button", { name: "Profile" }));
    await expect(pages).toHaveTextContent("1–10 of 40");

    // A bigger page keeps the first visible row, here the first row of all.
    await userEvent.click(canvas.getByRole("button", { name: "Rows per page 10" }));
    await userEvent.click(await canvas.findByRole("menuitemradio", { name: "25" }));
    await expect(pages).toHaveTextContent("1–25 of 40");
    await expect(table.querySelectorAll("tbody tr")).toHaveLength(25);
  },
});

export const PaginatedFewRows = meta.story({
  args: { pageSize: 10 },
  play: async ({ canvas }) => {
    // Rows that fit on the smallest page need no page controls.
    await expect(canvas.queryByRole("navigation")).not.toBeInTheDocument();
  },
});

export const Selectable = meta.story({
  args: { options: { getRowId: (row) => row.profile } },
  parameters: { controls: { disable: true } },
  render: function Render(args) {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(["KAT"]));
    return (
      <DataTable
        {...args}
        selection={{
          selected,
          onSelectedChange: setSelected,
          label: (row) => `Select ${row.profile}`,
          allLabel: "Select every profile",
        }}
      />
    );
  },
  play: async ({ canvas, userEvent }) => {
    const all = canvas.getByRole<HTMLInputElement>("checkbox", { name: "Select every profile" });
    await expect(canvas.getByRole("checkbox", { name: "Select KAT" })).toBeChecked();
    await expect(all.indeterminate).toBe(true);

    await userEvent.click(canvas.getByRole("checkbox", { name: "Select GMK" }));
    await expect(canvas.getByRole("checkbox", { name: "Select GMK" })).toBeChecked();

    // With some rows chosen, the header checkbox clears the choice.
    await userEvent.click(all);
    await expect(canvas.queryAllByRole("checkbox", { checked: true })).toHaveLength(0);

    // With none chosen, it chooses every row.
    await userEvent.click(all);
    await expect(canvas.queryAllByRole("checkbox", { checked: false })).toHaveLength(0);
    await expect(all.indeterminate).toBe(false);
  },
});
