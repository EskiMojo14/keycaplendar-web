import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  statisticsDateRange,
  statisticsYears,
  type StatisticsGroupBy,
  type TimelineCategory,
} from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  statisticsYearBoundsOptions,
  timelineGroupsOptions,
  timelineOptions,
  type StatisticsFilters,
} from "#/routes/statistics/-queries";
import { groupFilterValues } from "#/routes/statistics/-search";
import {
  TimelineBreakdown,
  type BreakdownView,
} from "#/routes/statistics/timelines/-components/timeline-breakdown";
import {
  breakdown,
  breakdownLimit,
  seriesLabel,
  type BreakdownPoint,
  type BreakdownSeries,
} from "#/routes/statistics/timelines/-components/timeline-breakdown/series";
import { TimelineHeatmap } from "#/routes/statistics/timelines/-components/timeline-heatmap";
import {
  heatmapCells,
  type HeatmapCell,
} from "#/routes/statistics/timelines/-components/timeline-heatmap/cells";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("timeline-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

const integer = new Intl.NumberFormat("en-GB");
const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
    Date.UTC(2000, month, 1),
  ),
);
const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const categories = ["gb", "ic"] as const satisfies ReadonlyArray<TimelineCategory>;

export interface TimelineStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
  category: TimelineCategory;
}

/** Sets per month of their group buy or interest check, overall and for each group. */
export function TimelineStatistics({ category, ...props }: TimelineStatisticsProps) {
  return (
    <div {...bem()}>
      <ButtonGroup
        variant="connected"
        aria-label={copy.timelines.categories.label}
        {...bem({ element: "categories" })}
      >
        {categories.map((option) => (
          <InternalLinkButton
            key={option}
            to="/statistics/timelines"
            search={(previous) => ({ ...previous, timeline: option })}
            // The default is left out of the URL, so a partial match would mark it current everywhere.
            activeOptions={{ exact: true }}
            replace
            resetScroll={false}
            color="tonal"
            icon={<MdSymbol registered>{copy.timelines.categories.options[option].icon}</MdSymbol>}
          >
            {copy.timelines.categories.options[option].label}
          </InternalLinkButton>
        ))}
      </ButtonGroup>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => JSON.stringify({ category, ...props })}
            errorComponent={TimelineError}
            onCatch={(error) => console.error("Could not load timeline statistics.", error)}
          >
            <Suspense
              fallback={
                <div {...bem({ element: "loading" })}>
                  <LoadingIndicator label={copy.timelines.loading} />
                </div>
              }
            >
              <TimelineData category={category} {...props} />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    </div>
  );
}

function TimelineError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.timelines.error}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.timelines.retry}
        </Button>
      }
    />
  );
}

function TimelineData({ filters, years, groupBy, category }: TimelineStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const shownYears = statisticsYears(years, bounds);
  const selection = { ...filters, ...statisticsDateRange(shownYears, bounds) };
  const timeline = useSuspenseQuery(timelineOptions({ supabase, selection, category }));
  const chosen = groupFilterValues(groupBy, filters);
  const groups = useSuspenseQuery(
    timelineGroupsOptions({
      supabase,
      selection,
      category,
      groupBy,
      limit: breakdownLimit(chosen),
    }),
  );
  useFetchErrorSnackbar({
    failed: timeline.isRefetchError || groups.isRefetchError,
    errorUpdatedAt: Math.max(timeline.errorUpdatedAt, groups.errorUpdatedAt),
    message: copy.timelines.refreshError,
    retryLabel: copy.timelines.retry,
    retry: () => Promise.all([timeline.refetch(), groups.refetch()]),
  });

  const dated = timeline.data.months.reduce((sum, { keysets }) => sum + keysets, 0);
  const total = dated + timeline.data.undated;
  if (total === 0) {
    return (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.timelines.empty}
        supporting={copy.timelines.emptyHelp}
        headingLevel={2}
      />
    );
  }

  return (
    <>
      <MonthsCard
        category={category}
        months={timeline.data.months}
        undated={timeline.data.undated}
        total={total}
        years={shownYears}
      />
      <BreakdownCard
        category={category}
        groupBy={groupBy}
        chosen={chosen.length > 0}
        years={shownYears}
        {...breakdown({ rows: groups.data, chosen, years: shownYears })}
      />
    </>
  );
}

interface MonthsCardProps {
  category: TimelineCategory;
  months: Parameters<typeof heatmapCells>[0];
  undated: number;
  total: number;
  years: [number, number];
}

function MonthsCard({ category, months, undated, total, years }: MonthsCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const { cells, levels } = heatmapCells(months, years);
  const yearRange = copy.filters.years.range(...years);
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: view })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.timelines.months.heading(category)}</h2>
          <p>
            {copy.timelines.months.anchor[category]} {copy.timelines.months.total(total)}
          </p>
        </div>
        <ButtonGroup
          variant="connected"
          size="extra-small"
          aria-label={copy.timelines.months.views.label}
          {...bem({ element: "views" })}
        >
          {(["chart", "table"] as const).map((option) => (
            <Button
              key={option}
              color="outlined"
              selected={option === view}
              onClick={() => setView(option)}
              icon={
                <MdSymbol registered>{copy.timelines.months.views.options[option].icon}</MdSymbol>
              }
            >
              {copy.timelines.months.views.options[option].label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {view === "chart" ? (
        <TimelineHeatmap category={category} cells={cells} levels={levels} yearRange={yearRange} />
      ) : (
        <DataTable
          caption={copy.timelines.months.caption(category)}
          hideCaption
          data={yearRows(cells)}
          columns={yearColumns}
          stickyHeader
        />
      )}
      {undated > 0 && category === "gb" && (
        <p {...bem({ element: "note" })}>{copy.timelines.months.undated(undated)}</p>
      )}
    </Card>
  );
}

interface YearRow {
  year: string;
  months: Array<number>;
  total: number;
}

function yearRows(cells: ReadonlyArray<HeatmapCell>): Array<YearRow> {
  return Array.from(
    Map.groupBy(cells, (cell) => cell.year),
    ([year, yearCells]) => {
      const counts = yearCells.map((cell) => cell.keysets);
      return { year, months: counts, total: counts.reduce((sum, count) => sum + count, 0) };
    },
  );
}

const yearHelper = createDataTableColumnHelper<YearRow>();
const yearColumns = yearHelper.columns([
  yearHelper.accessor("year", { header: copy.timelines.months.year, enableSorting: false }),
  ...monthNames.map((name, month) =>
    yearHelper.accessor((row) => row.months[month] ?? 0, {
      id: `month-${month}`,
      header: name,
      enableSorting: false,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
  ),
  yearHelper.accessor("total", {
    header: copy.timelines.months.yearTotal,
    enableSorting: false,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
]);

interface BreakdownCardProps {
  category: TimelineCategory;
  groupBy: StatisticsGroupBy;
  /** Whether the reader chose the groups, rather than seeing the largest. */
  chosen: boolean;
  years: [number, number];
  series: ReadonlyArray<BreakdownSeries>;
  months: ReadonlyArray<Date>;
  points: ReadonlyArray<BreakdownPoint>;
}

const breakdownViews = ["bars", "lines", "table"] as const;

function BreakdownCard({
  category,
  groupBy,
  chosen,
  years,
  series,
  months,
  points,
}: BreakdownCardProps) {
  const [view, setView] = useState<BreakdownView | "table">("bars");
  const named = series.filter(({ group }) => group !== undefined).length;
  const folded = chosen && series.length > named;
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: view })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.timelines.breakdown.heading(groupBy)}</h2>
          <p>
            {[
              copy.timelines.breakdown.help(groupBy, named, chosen),
              folded && copy.timelines.breakdown.folded(named),
              copy.timelines.breakdown.note(groupBy),
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        </div>
        <ButtonGroup
          variant="connected"
          size="extra-small"
          aria-label={copy.timelines.breakdown.views.label}
          {...bem({ element: "views", modifier: "breakdown" })}
        >
          {breakdownViews.map((option) => (
            <Button
              key={option}
              color="outlined"
              selected={option === view}
              onClick={() => setView(option)}
              icon={
                <MdSymbol registered>
                  {copy.timelines.breakdown.views.options[option].icon}
                </MdSymbol>
              }
            >
              {copy.timelines.breakdown.views.options[option].label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {view === "table" ? (
        <DataTable
          caption={copy.timelines.breakdown.caption(category, groupBy)}
          hideCaption
          data={breakdownRows(series, points)}
          columns={breakdownColumns(groupBy, series)}
          options={breakdownTableOptions}
          pageSize={25}
          stickyHeader
        />
      ) : (
        <TimelineBreakdown
          category={category}
          groupBy={groupBy}
          view={view}
          series={series}
          months={months}
          points={points}
          yearRange={copy.filters.years.range(...years)}
        />
      )}
    </Card>
  );
}

interface BreakdownRow {
  month: Date;
  /** Sets for each series, in series order. */
  counts: Array<number>;
  total: number;
}

/** A row for each month with any sets. */
function breakdownRows(
  series: ReadonlyArray<BreakdownSeries>,
  points: ReadonlyArray<BreakdownPoint>,
): Array<BreakdownRow> {
  const order = new Map(series.map(({ key }, index) => [key, index]));
  const rows = new Map<number, BreakdownRow>();
  for (const point of points) {
    const time = point.month.getTime();
    const row = rows.get(time) ?? {
      month: point.month,
      counts: series.map(() => 0),
      total: 0,
    };
    row.counts[order.get(point.series) ?? 0] = point.keysets;
    row.total += point.keysets;
    rows.set(time, row);
  }
  return [...rows.values()].filter((row) => row.total > 0);
}

const breakdownHelper = createDataTableColumnHelper<BreakdownRow>();
const breakdownTableOptions = {
  initialState: { sorting: [{ id: "month", desc: true }] },
};

function breakdownColumns(groupBy: StatisticsGroupBy, series: ReadonlyArray<BreakdownSeries>) {
  return breakdownHelper.columns([
    breakdownHelper.accessor((row) => row.month.getTime(), {
      id: "month",
      header: copy.timelines.breakdown.month,
      sortFn: "basic",
      sortDescFirst: true,
      cell: (info) => monthYear.format(info.getValue()),
    }),
    breakdownHelper.group({
      id: "groups",
      header: copy.filters.groupBy.options[groupBy],
      columns: breakdownHelper.columns(
        series.map((entry, index) =>
          breakdownHelper.accessor((row) => row.counts[index] ?? 0, {
            id: `series-${index}`,
            header: seriesLabel(entry),
            sortFn: "basic",
            sortDescFirst: true,
            meta: { numeric: true },
            cell: (info) => integer.format(info.getValue()),
          }),
        ),
      ),
    }),
    breakdownHelper.accessor("total", {
      header: copy.timelines.breakdown.total,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
  ]);
}
