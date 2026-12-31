import { materialShape } from "@kyralabs/m3e-shapes";
import {
  FlexRender,
  functionalUpdate,
  useTable,
  type Header,
  type PaginationState,
  type RowData,
  type SortDirection,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import { useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Checkbox } from "#/shared/components/checkbox";
import { EmptyState } from "#/shared/components/empty-state";
import { Menu, MenuItem, type MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";

import * as copy from "./copy";
import { crossfadeRows } from "./crossfade";
import { usePinnedSizes } from "./pinned-sizes";
import {
  dataTableFeatures,
  dataTablePageSizes,
  type DataTablePageSize,
  type DataTableColumnMeta,
  type DataTableColumns,
  type DataTableFeatures,
  type DataTableOptions,
} from "./table";

const bem = BEMHelper("data-table");
const emptyBackdrop = materialShape("Puffy");

/** Changes the page size, keeping the first visible row on the new page. */
function resizePage({ pageIndex, pageSize }: PaginationState, size: number): PaginationState {
  return { pageIndex: Math.floor((pageIndex * pageSize) / size), pageSize: size };
}

export interface DataTableSelection<TData extends RowData> {
  /** The chosen rows' IDs, as `options.getRowId` gives them. */
  selected: ReadonlySet<string>;
  onSelectedChange: (selected: Set<string>) => void;
  /** Names a row's checkbox, such as "Select GMK". */
  label: (row: TData) => string;
  /** Names the header checkbox, which chooses every row or clears the choice. */
  allLabel: string;
}

export interface DataTableProps<TData extends RowData> extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  /** Keep stable between meaningful changes, so the row model isn't rebuilt on every render. */
  data: Array<TData>;
  /** Define at module scope with `createDataTableColumnHelper`. */
  columns: DataTableColumns<TData>;
  /** Forwarded table options, such as `initialState` or `enableSorting`. */
  options?: DataTableOptions<TData>;
  /** Names the table. Keep it visible unless a nearby heading already says the same. */
  caption: ReactNode;
  hideCaption?: boolean;
  /** Keeps the header row visible while the rows scroll within `--md-comp-data-table-max-block-size`. */
  stickyHeader?: boolean;
  /** Replaces the default empty state shown when there are no rows, such as with a more specific `EmptyState`. */
  empty?: ReactNode;
  /**
   * Splits the rows into pages of this many rows, with controls to change page and page size.
   * The controls appear once there are more rows than the smallest page size. Changing this
   * replaces the size the reader chose.
   */
  pageSize?: DataTablePageSize;
  /**
   * Adds a checkbox to each row, for choosing rows. The caller owns the choice. Rows need stable
   * IDs, so pass `options.getRowId`.
   */
  selection?: DataTableSelection<TData>;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  options,
  caption,
  hideCaption = false,
  stickyHeader = false,
  pageSize,
  selection,
  empty = (
    <EmptyState
      icon={<MdSymbol>table_rows</MdSymbol>}
      backdrop={emptyBackdrop}
      title={copy.empty}
      headingLevel={3}
    />
  ),
  className,
  ...props
}: DataTableProps<TData>) {
  const captionId = useId();
  const tableRef = useRef<HTMLTableElement>(null);
  usePinnedSizes(tableRef);
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>(() => options?.initialState?.sorting ?? []);
  const [requestedPagination, setPagination] = useState<PaginationState>(() => ({
    pageIndex: 0,
    pageSize: pageSize ?? dataTablePageSizes[0],
  }));
  const [previousPageSize, setPreviousPageSize] = useState(pageSize);
  if (pageSize !== previousPageSize) {
    setPreviousPageSize(pageSize);
    if (pageSize !== undefined) setPagination((current) => resizePage(current, pageSize));
  }
  const rowCount = data.length;
  const lastPageIndex = Math.max(0, Math.ceil(rowCount / requestedPagination.pageSize) - 1);
  // The rows can shrink below the current page when `options` turn off automatic page resets.
  const pagination =
    requestedPagination.pageIndex > lastPageIndex
      ? { ...requestedPagination, pageIndex: lastPageIndex }
      : requestedPagination;
  /** Crossfades the rows while `update` changes which rows show. */
  const changeRows = (update: () => void) => {
    const [table, body, overlay] = [tableRef.current, bodyRef.current, outgoingRef.current];
    if (!table || !body || !overlay) {
      update();
      return;
    }
    crossfadeRows({ table, body, overlay, update: () => flushSync(update) });
  };
  const changeSorting = (updater: Updater<SortingState>) => {
    const next = functionalUpdate(updater, sorting);
    changeRows(() => {
      setSorting(next);
      // A new order starts from its first page.
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    });
  };
  // The table value changes whenever sorting does, so reads from it here stay current under
  // React Compiler. Children receive plain values rather than stable header objects.
  const table = useTable({
    ...options,
    features: dataTableFeatures,
    data,
    columns,
    state: { sorting, pagination },
    onSortingChange: changeSorting,
    // The table resets the page itself when its rows change, so this doesn't crossfade.
    onPaginationChange: setPagination,
    manualPagination: pageSize === undefined,
  });
  const rows = table.getRowModel().rows;
  const allRowIds = selection ? table.getCoreRowModel().rows.map((row) => row.id) : [];
  const selectedCount = allRowIds.filter((id) => selection?.selected.has(id)).length;
  const headerRowCount = table.getHeaderGroups().length;
  const paginated = pageSize !== undefined && rowCount > dataTablePageSizes[0];
  return (
    <div {...props} {...bem({ modifiers: { "sticky-header": stickyHeader }, extra: className })}>
      {/* Wide tables scroll sideways, so keyboard users must be able to focus the scroller. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section {...bem("scroller")} aria-labelledby={captionId} tabIndex={0}>
        <table ref={tableRef} {...bem("table")}>
          <caption id={captionId} {...bem("caption", { hidden: hideCaption })}>
            <span {...bem("caption-text")}>{caption}</span>
          </caption>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr
                key={group.id}
                {...bem("header-row")}
                // A sticky header stacks its rows, so grouped headers stay above their columns.
                style={{ "--_data-table-header-depth": group.depth }}
              >
                {selection && group.depth === 0 && (
                  <td rowSpan={headerRowCount} {...bem("header-cell", "checkbox")}>
                    <Checkbox
                      aria-label={selection.allLabel}
                      checked={selectedCount > 0 && selectedCount === allRowIds.length}
                      indeterminate={selectedCount > 0 && selectedCount < allRowIds.length}
                      onChange={() =>
                        selection.onSelectedChange(new Set(selectedCount > 0 ? [] : allRowIds))
                      }
                    />
                  </td>
                )}
                {group.headers.map((header) => (
                  <HeaderCell
                    key={header.id}
                    header={header}
                    sorted={header.column.getIsSorted()}
                    canSort={header.column.getCanSort()}
                  />
                ))}
              </tr>
            ))}
          </thead>
          <tbody ref={bodyRef} {...bem("body")}>
            {rows.length ? (
              rows.map((row) => (
                <tr key={row.id} {...bem("row", { selected: !!selection?.selected.has(row.id) })}>
                  {selection && (
                    <td {...bem("cell", "checkbox")}>
                      <Checkbox
                        aria-label={selection.label(row.original)}
                        checked={selection.selected.has(row.id)}
                        onChange={(event) => {
                          const next = new Set(selection.selected);
                          if (event.currentTarget.checked) next.add(row.id);
                          else next.delete(row.id);
                          selection.onSelectedChange(next);
                        }}
                      />
                    </td>
                  )}
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      {...bem("cell", {
                        numeric: !!cell.column.columnDef.meta?.numeric,
                        ...pinModifiers(cell.column.columnDef.meta?.pin),
                      })}
                    >
                      <FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr {...bem("row", "empty")}>
                <td
                  {...bem("cell", "empty")}
                  colSpan={table.getAllLeafColumns().length + (selection ? 1 : 0)}
                >
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div ref={outgoingRef} {...bem("outgoing")} aria-hidden inert />
      </section>
      {paginated && (
        <Pagination
          pageIndex={pagination.pageIndex}
          pageSize={pagination.pageSize}
          rowCount={rowCount}
          lastPageIndex={lastPageIndex}
          onPageIndexChange={(pageIndex) =>
            changeRows(() => setPagination({ ...pagination, pageIndex }))
          }
          onPageSizeChange={(size) => changeRows(() => setPagination(resizePage(pagination, size)))}
        />
      )}
    </div>
  );
}

interface PaginationProps {
  pageIndex: number;
  pageSize: number;
  rowCount: number;
  lastPageIndex: number;
  onPageIndexChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: DataTablePageSize) => void;
}

function Pagination({
  pageIndex,
  pageSize,
  rowCount,
  lastPageIndex,
  onPageIndexChange,
  onPageSizeChange,
}: PaginationProps) {
  const sizeLabelId = useId();
  const first = pageIndex * pageSize + 1;
  const last = Math.min(rowCount, first + pageSize - 1);
  const onFirstPage = pageIndex === 0;
  const onLastPage = pageIndex === lastPageIndex;
  function renderSizeTrigger(props: MenuTriggerProps) {
    return (
      <Button
        {...props}
        type="button"
        color="text"
        size="small"
        aria-labelledby={`${sizeLabelId} ${props.id}`}
        icon={<MdSymbol>arrow_drop_down</MdSymbol>}
      >
        {pageSize}
      </Button>
    );
  }
  return (
    <nav aria-label={copy.pagination.label} {...bem("pagination")}>
      <div {...bem("page-size")}>
        <span id={sizeLabelId}>{copy.pagination.rowsPerPage}</span>
        <Menu align="end" trigger={renderSizeTrigger}>
          {dataTablePageSizes.map((size) => (
            <MenuItem
              key={size}
              selected={size === pageSize}
              onClick={() => {
                if (size !== pageSize) onPageSizeChange(size);
              }}
            >
              {size}
            </MenuItem>
          ))}
        </Menu>
      </div>
      <output {...bem("range")}>{copy.pagination.range(first, last, rowCount)}</output>
      {/* `aria-disabled` rather than `disabled`, so a button keeps focus on reaching either end. */}
      <div {...bem("page-buttons")}>
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.first}
          icon={<MdSymbol>first_page</MdSymbol>}
          aria-disabled={onFirstPage}
          onClick={() => onPageIndexChange(0)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.previous}
          icon={<MdSymbol>chevron_left</MdSymbol>}
          aria-disabled={onFirstPage}
          onClick={() => onPageIndexChange(pageIndex - 1)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.next}
          icon={<MdSymbol>chevron_right</MdSymbol>}
          aria-disabled={onLastPage}
          onClick={() => onPageIndexChange(pageIndex + 1)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.last}
          icon={<MdSymbol>last_page</MdSymbol>}
          aria-disabled={onLastPage}
          onClick={() => onPageIndexChange(lastPageIndex)}
        />
      </div>
    </nav>
  );
}

const ariaSort = { asc: "ascending", desc: "descending" } as const;

interface HeaderCellProps<TData extends RowData> {
  header: Header<DataTableFeatures, TData>;
  sorted: false | SortDirection;
  canSort: boolean;
}

function pinModifiers(pin: DataTableColumnMeta["pin"]) {
  return { "pinned-start": pin === "start", "pinned-end": pin === "end" };
}

function HeaderCell<TData extends RowData>({ header, sorted, canSort }: HeaderCellProps<TData>) {
  const { column } = header;
  // Fills the space above an ungrouped column, whose own header is in a later row.
  if (header.isPlaceholder) {
    return (
      <td
        colSpan={header.colSpan}
        {...bem("header-cell", {
          placeholder: true,
          ...pinModifiers(column.columnDef.meta?.pin),
        })}
      />
    );
  }
  const group = header.subHeaders.length > 0;
  const numeric = !!column.columnDef.meta?.numeric;
  const label = <FlexRender header={header} />;
  const labelText = typeof column.columnDef.header === "string" ? column.columnDef.header : null;
  return (
    <th
      // A group's header names every column below it.
      scope={group ? "colgroup" : "col"}
      colSpan={header.colSpan}
      aria-sort={sorted ? ariaSort[sorted] : undefined}
      {...bem("header-cell", {
        group,
        numeric,
        sortable: canSort,
        sorted: !!sorted,
        descending: sorted === "desc",
        ...pinModifiers(group ? undefined : column.columnDef.meta?.pin),
      })}
    >
      {canSort ? (
        <button type="button" {...bem("sort-button")} onClick={column.getToggleSortingHandler()}>
          {labelText === null ? (
            label
          ) : (
            <WillEmphasize {...bem("sort-label")}>{labelText}</WillEmphasize>
          )}
          <MdSymbol {...bem("sort-icon")} size={18}>
            arrow_upward
          </MdSymbol>
        </button>
      ) : group ? (
        <span {...bem("group-label")}>{label}</span>
      ) : (
        label
      )}
    </th>
  );
}
