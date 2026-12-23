import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense } from "react";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  statisticsDateRange,
  statisticsYears,
  type StatisticsGroupBy,
} from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  statisticsYearBoundsOptions,
  statusGroupsOptions,
  statusTotalsOptions,
  type KeysetStatus,
  type StatisticsFilters,
  type StatusGroup,
} from "#/routes/statistics/-queries";
import { Button } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { useUtcToday } from "#/shared/lib/utc-today";
import { Constants } from "#types/supabase";

const bem = BEMHelper("status-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

const statuses = Constants.public.Enums.keyset_status;
const integer = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });

export interface StatusStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
}

/** Sets by status for the selection, overall and for its largest groups. */
export function StatusStatistics(props: StatusStatisticsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify(props)}
          errorComponent={StatusError}
          onCatch={(error) => console.error("Could not load status statistics.", error)}
        >
          <Suspense
            fallback={
              <div {...bem({ element: "loading" })}>
                <LoadingIndicator label={copy.status.loading} />
              </div>
            }
          >
            <StatusData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function StatusError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.status.error}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.status.retry}
        </Button>
      }
    />
  );
}

function StatusData({ filters, years, groupBy }: StatusStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const today = useUtcToday();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const selection = {
    ...filters,
    ...statisticsDateRange(statisticsYears(years, bounds, today), bounds),
  };
  const totals = useSuspenseQuery(statusTotalsOptions({ supabase, selection }));
  const groups = useSuspenseQuery(statusGroupsOptions({ supabase, selection, groupBy }));
  useFetchErrorSnackbar({
    failed: totals.isRefetchError || groups.isRefetchError,
    errorUpdatedAt: Math.max(totals.errorUpdatedAt, groups.errorUpdatedAt),
    message: copy.status.refreshError,
    retryLabel: copy.status.retry,
    retry: () => Promise.all([totals.refetch(), groups.refetch()]),
  });

  const counts = new Map(totals.data.map(({ status, keysets }) => [status, keysets]));
  const total = totals.data.reduce((sum, { keysets }) => sum + keysets, 0);
  if (total === 0) {
    return (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.status.empty}
        supporting={copy.status.emptyHelp}
        headingLevel={2}
      />
    );
  }

  const rows = statuses.map((status) => ({ status, keysets: counts.get(status) ?? 0, total }));
  return (
    <div {...bem()}>
      <Card variant="outlined" {...bem({ element: "card" })}>
        <h2>{copy.status.totals.heading}</h2>
        <p>{copy.status.totals.anchor}</p>
        <DataTable
          caption={copy.status.totals.caption}
          hideCaption
          data={rows}
          columns={totalsColumns}
        />
      </Card>
      <Card variant="outlined" {...bem({ element: "card", modifier: "wide" })}>
        <h2>{copy.status.groups.heading(groupBy)}</h2>
        {copy.status.groups.note(groupBy) && <p>{copy.status.groups.note(groupBy)}</p>}
        <DataTable
          caption={copy.status.groups.caption(groupBy)}
          hideCaption
          data={groups.data}
          columns={groupColumns(groupBy)}
          options={groupTableOptions}
          pageSize={10}
          stickyHeader
        />
      </Card>
    </div>
  );
}

interface TotalsRow {
  status: KeysetStatus;
  keysets: number;
  total: number;
}

const totalsHelper = createDataTableColumnHelper<TotalsRow>();
const totalsColumns = totalsHelper.columns([
  totalsHelper.accessor("status", {
    header: copy.status.totals.status,
    enableSorting: false,
    cell: (info) => copy.statusLabels[info.getValue()],
  }),
  totalsHelper.accessor("keysets", {
    header: copy.status.totals.sets,
    enableSorting: false,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  totalsHelper.accessor((row) => row.keysets / row.total, {
    id: "share",
    header: copy.status.totals.share,
    enableSorting: false,
    meta: { numeric: true },
    cell: (info) => percent.format(info.getValue()),
  }),
]);

const groupHelper = createDataTableColumnHelper<StatusGroup>();
const groupTableOptions = { initialState: { sorting: [{ id: "keysets", desc: true }] } };

function groupColumns(groupBy: StatisticsGroupBy) {
  return groupHelper.columns([
    groupHelper.accessor("value", {
      header: copy.filters.groupBy.options[groupBy],
      sortFn: "collated",
    }),
    ...statuses.map((status) =>
      groupHelper.accessor(
        (group) => group.statuses.find((count) => count.status === status)?.keysets ?? 0,
        {
          id: status,
          header: copy.statusLabels[status],
          sortFn: "basic",
          sortDescFirst: true,
          meta: { numeric: true },
          cell: (info) => integer.format(info.getValue()),
        },
      ),
    ),
    groupHelper.accessor("keysets", {
      header: copy.status.groups.total,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
  ]);
}
