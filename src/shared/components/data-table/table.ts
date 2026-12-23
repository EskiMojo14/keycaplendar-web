import {
  constructSortFn,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  type RowData,
  type TableOptions,
} from "@tanstack/react-table";

export interface DataTableColumnMeta {
  /** Right-aligns the column, header included, and uses tabular figures. */
  numeric?: boolean;
  /**
   * Keeps the column in view while the rest scroll sideways. Pin only the first column to the start
   * and the last to the end; a pinned column never moves away from its edge.
   */
  pin?: "start" | "end";
}

/** The rows-per-page choices a paginated table offers. */
export const dataTablePageSizes = [10, 25, 50, 100] as const;
export type DataTablePageSize = (typeof dataTablePageSizes)[number];

const collator = new Intl.Collator("en-GB", { numeric: true, sensitivity: "base" });

/** Compares text the way readers expect: locale-aware, with natural number order. */
const sortFn_collated = constructSortFn({
  ...sortFn_text,
  sort: (a: string, b: string) => collator.compare(a, b),
});

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { collated: sortFn_collated, basic: sortFn_basic },
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;

/**
 * Table options a `DataTable` forwards, such as `initialState`, `enableSorting` or `getRowId`.
 * The table owns its sorting and pagination state, so it can crossfade the rows when either
 * changes.
 */
export type DataTableOptions<TData extends RowData> = Omit<
  TableOptions<DataTableFeatures, TData>,
  | "features"
  | "data"
  | "columns"
  | "state"
  | "onSortingChange"
  | "onPaginationChange"
  | "manualPagination"
>;

export type DataTableColumns<TData extends RowData> = TableOptions<
  DataTableFeatures,
  TData
>["columns"];

/** Creates a column helper bound to the data table's features and column meta. */
export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}
