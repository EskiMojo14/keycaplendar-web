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
  rankedOptions,
  statisticsYearBoundsOptions,
  timelineOptions,
  type RankedGroup,
  type StatisticsFilters,
} from "#/routes/statistics/-queries";
import { groupFilter } from "#/routes/statistics/-search";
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
const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });
const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
    Date.UTC(2000, month, 1),
  ),
);
const categories = ["gb", "ic"] as const satisfies ReadonlyArray<TimelineCategory>;

export interface TimelineStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
  category: TimelineCategory;
}

/** Sets per month of their group buy or interest check, and the groups with the most sets. */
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
            replace
            resetScroll={false}
            color="tonal"
          >
            {copy.timelines.categories.options[option]}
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
  const ranked = useSuspenseQuery(
    rankedOptions({ supabase, selection, groupBy, anchor: category }),
  );
  useFetchErrorSnackbar({
    failed: timeline.isRefetchError || ranked.isRefetchError,
    errorUpdatedAt: Math.max(timeline.errorUpdatedAt, ranked.errorUpdatedAt),
    message: copy.timelines.refreshError,
    retryLabel: copy.timelines.retry,
    retry: () => Promise.all([timeline.refetch(), ranked.refetch()]),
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
      <Card variant="outlined" {...bem({ element: "card", modifier: "table" })}>
        <h2>{copy.timelines.ranked.heading(groupBy)}</h2>
        {copy.timelines.ranked.note(groupBy) && <p>{copy.timelines.ranked.note(groupBy)}</p>}
        <DataTable
          caption={copy.timelines.ranked.caption(groupBy)}
          hideCaption
          data={ranked.data}
          columns={rankedColumns(groupBy, total)}
          options={rankedTableOptions}
          pageSize={10}
          stickyHeader
        />
      </Card>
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
            >
              {copy.timelines.months.views[option]}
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

const rankedHelper = createDataTableColumnHelper<RankedGroup>();
const rankedTableOptions = { initialState: { sorting: [{ id: "keysets", desc: true }] } };

function rankedColumns(groupBy: StatisticsGroupBy, total: number) {
  return rankedHelper.columns([
    rankedHelper.accessor("value", {
      header: copy.filters.groupBy.options[groupBy],
      sortFn: "collated",
      cell: (info) => (
        <InternalLinkButton
          to="/statistics/timelines"
          search={(previous) => ({ ...previous, ...groupFilter(groupBy, info.getValue()) })}
          resetScroll={false}
          color="text"
          size="extra-small"
          tooltip={copy.timelines.ranked.filter(info.getValue())}
          {...bem({ element: "group-link" })}
        >
          {info.getValue()}
        </InternalLinkButton>
      ),
    }),
    rankedHelper.accessor("keysets", {
      header: copy.timelines.ranked.sets,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
    rankedHelper.accessor((group) => group.keysets / total, {
      id: "share",
      header: copy.timelines.ranked.share,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => percent.format(info.getValue()),
    }),
  ]);
}
