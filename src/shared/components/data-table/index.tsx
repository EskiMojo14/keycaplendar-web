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
import { EmptyState } from "#/shared/components/empty-state";
import { Menu, MenuItem, type MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";

import * as copy from "./copy";
import { crossfadeRows } from "./crossfade";
import {
  dataTableFeatures,
  dataTablePageSizes,
  type DataTablePageSize,
  type DataTableColumns,
  type DataTableFeatures,
  type DataTableOptions,
} from "./table";

const bem = BEMHelper("data-table");
const emptyBackdrop = materialShape("Puffy");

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
  /** Keeps the header row visible while the rows scroll within `--data-table-max-block-size`. */
  stickyHeader?: boolean;
  /** Replaces the default empty state shown when there are no rows, such as with a more specific `EmptyState`. */
  empty?: ReactNode;
  /**
   * Splits the rows into pages of this many rows, with controls to change page and page size.
   * The controls appear once there are more rows than the smallest page size.
   */
  pageSize?: DataTablePageSize;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  options,
  caption,
  hideCaption = false,
  stickyHeader = false,
  pageSize,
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
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>(() => options?.initialState?.sorting ?? []);
  const [pagination, setPagination] = useState<PaginationState>(() => ({
    pageIndex: 0,
    pageSize: pageSize ?? dataTablePageSizes[0],
  }));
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
  const rowCount = table.getRowCount();
  const paginated = pageSize !== undefined && rowCount > dataTablePageSizes[0];
  return (
    <div {...props} {...bem({ modifiers: { "sticky-header": stickyHeader }, extra: className })}>
      {/* Wide tables scroll sideways, so keyboard users must be able to focus the scroller. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section {...bem("scroller")} aria-labelledby={captionId} tabIndex={0}>
        <table ref={tableRef} {...bem("table")}>
          <caption id={captionId} {...bem("caption", { hidden: hideCaption })}>
            {caption}
          </caption>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} {...bem("header-row")}>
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
                <tr key={row.id} {...bem("row")}>
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      {...bem("cell", { numeric: !!cell.column.columnDef.meta?.numeric })}
                    >
                      <FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr {...bem("row", "empty")}>
                <td {...bem("cell", "empty")} colSpan={table.getAllLeafColumns().length}>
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
          canPrevious={table.getCanPreviousPage()}
          canNext={table.getCanNextPage()}
          onPageIndexChange={(pageIndex) =>
            changeRows(() => setPagination((current) => ({ ...current, pageIndex })))
          }
          onPageSizeChange={(size) =>
            changeRows(() =>
              // Keep the first visible row on the new page.
              setPagination((current) => ({
                pageIndex: Math.floor((current.pageIndex * current.pageSize) / size),
                pageSize: size,
              })),
            )
          }
          lastPageIndex={Math.max(0, table.getPageCount() - 1)}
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
  canPrevious: boolean;
  canNext: boolean;
  onPageIndexChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: DataTablePageSize) => void;
}

function Pagination({
  pageIndex,
  pageSize,
  rowCount,
  lastPageIndex,
  canPrevious,
  canNext,
  onPageIndexChange,
  onPageSizeChange,
}: PaginationProps) {
  const sizeLabelId = useId();
  const first = pageIndex * pageSize + 1;
  const last = Math.min(rowCount, first + pageSize - 1);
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
      <div {...bem("page-buttons")}>
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.first}
          icon={<MdSymbol>first_page</MdSymbol>}
          disabled={!canPrevious}
          onClick={() => onPageIndexChange(0)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.previous}
          icon={<MdSymbol>chevron_left</MdSymbol>}
          disabled={!canPrevious}
          onClick={() => onPageIndexChange(pageIndex - 1)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.next}
          icon={<MdSymbol>chevron_right</MdSymbol>}
          disabled={!canNext}
          onClick={() => onPageIndexChange(pageIndex + 1)}
        />
        <IconButton
          type="button"
          color="standard"
          tooltip={copy.pagination.last}
          icon={<MdSymbol>last_page</MdSymbol>}
          disabled={!canNext}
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

function HeaderCell<TData extends RowData>({ header, sorted, canSort }: HeaderCellProps<TData>) {
  const { column } = header;
  const numeric = !!column.columnDef.meta?.numeric;
  const label = header.isPlaceholder ? null : <FlexRender header={header} />;
  const labelText = typeof column.columnDef.header === "string" ? column.columnDef.header : null;
  return (
    <th
      scope="col"
      colSpan={header.colSpan}
      aria-sort={sorted ? ariaSort[sorted] : undefined}
      {...bem("header-cell", {
        numeric,
        sortable: canSort,
        sorted: !!sorted,
        descending: sorted === "desc",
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
      ) : (
        label
      )}
    </th>
  );
}
