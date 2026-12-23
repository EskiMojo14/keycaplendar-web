import { materialShape } from "@kyralabs/m3e-shapes";
import {
  FlexRender,
  functionalUpdate,
  useTable,
  type Header,
  type RowData,
  type SortDirection,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import { useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";

import * as copy from "./copy";
import { crossfadeRows } from "./crossfade";
import {
  dataTableFeatures,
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
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  options,
  caption,
  hideCaption = false,
  stickyHeader = false,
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
  const changeSorting = (updater: Updater<SortingState>) => {
    const next = functionalUpdate(updater, sorting);
    const [table, body, overlay] = [tableRef.current, bodyRef.current, outgoingRef.current];
    if (!table || !body || !overlay) {
      setSorting(next);
      return;
    }
    crossfadeRows({ table, body, overlay, update: () => flushSync(() => setSorting(next)) });
  };
  // The table value changes whenever sorting does, so reads from it here stay current under
  // React Compiler. Children receive plain values rather than stable header objects.
  const table = useTable({
    ...options,
    features: dataTableFeatures,
    data,
    columns,
    state: { sorting },
    onSortingChange: changeSorting,
  });
  const rows = table.getRowModel().rows;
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
    </div>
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
