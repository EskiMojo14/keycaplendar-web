import { materialShape } from "@kyralabs/m3e-shapes";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { StatisticsBoundary } from "#/routes/statistics/-components/statistics-boundary";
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
  type StatisticsFilters,
  type StatusGroup,
} from "#/routes/statistics/-queries";
import { StatusBar } from "#/routes/statistics/status/-components/status-bar";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import type { ExtendedColor } from "#/shared/constants/colors";
import { keysetStatusColors } from "#/shared/constants/keyset-status";
import { integer, percentPrecise } from "#/shared/lib/intl/numbers";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { Constants } from "#types/supabase";

const bem = BEMHelper("status-statistics");
const rootRouteApi = getRouteApi("__root__");
const emptyBackdrop = materialShape("Puffy");

const statuses = Constants.public.Enums.keyset_status;

export interface StatusStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
}

/** Sets by status for the selection, overall and for its largest groups. */
export function StatusStatistics(props: StatusStatisticsProps) {
  return (
    <StatisticsBoundary
      resetKey={JSON.stringify(props)}
      loading={copy.status.loading}
      error={copy.status.error}
      retry={copy.status.retry}
    >
      <StatusData {...props} />
    </StatisticsBoundary>
  );
}

function StatusData({ filters, years, groupBy }: StatusStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const selection = {
    ...filters,
    ...statisticsDateRange(statisticsYears(years, bounds), bounds),
  };
  const [totals, groups] = useSuspenseQueries({
    queries: [
      statusTotalsOptions({ supabase, selection }),
      statusGroupsOptions({ supabase, selection, groupBy }),
    ],
  });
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

  const rows = statuses.map((status) => ({ status, keysets: counts.get(status) ?? 0 }));
  return (
    <div {...bem()}>
      <Card variant="outlined" {...bem({ element: "card" })}>
        <h2>{copy.status.totals.heading}</h2>
        <StatusBar counts={rows} />
        <dl {...bem({ element: "figures" })}>
          {rows.map(({ status, keysets }) => (
            <div
              key={status}
              {...bem({ element: "figure" })}
              style={figureColors(keysetStatusColors[status])}
            >
              <dt {...bem({ element: "status" })}>{copy.statusLabels[status]}</dt>
              <dd {...bem({ element: "count" })}>{integer.format(keysets)}</dd>
              <dd {...bem({ element: "share" })}>{percentPrecise.format(keysets / total)}</dd>
            </div>
          ))}
        </dl>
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

/** A status figure's container colours, harmonised like the status chips so the two match. */
function figureColors(color: ExtendedColor) {
  const foreground = `--md-extended-color-${color}-harmonized-on-color-container`;
  return {
    "--status-figure-container": `var(--md-extended-color-${color}-harmonized-color-container)`,
    "--status-figure-foreground": `var(${foreground})`,
    "--status-figure-foreground-is-light": schemeLightnessValue(foreground),
  };
}

const groupHelper = createDataTableColumnHelper<StatusGroup>();
const groupTableOptions = { initialState: { sorting: [{ id: "keysets", desc: true }] } };

function groupColumns(groupBy: StatisticsGroupBy) {
  return groupHelper.columns([
    groupHelper.accessor("value", {
      header: copy.filters.groupBy.options[groupBy],
      sortFn: "collated",
    }),
    groupHelper.group({
      id: "statuses",
      header: copy.status.groups.statuses,
      columns: groupHelper.columns(
        statuses.map((status) =>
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
      ),
    }),
    groupHelper.accessor("keysets", {
      header: copy.status.groups.total,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
  ]);
}
