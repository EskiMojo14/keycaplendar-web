import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQueries,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { DurationBoxPlot } from "#/routes/statistics/-components/duration-box-plot";
import { DurationHistogram } from "#/routes/statistics/-components/duration-histogram";
import {
  statisticsDateRange,
  statisticsYears,
  type DurationMeasure,
  type StatisticsGroupBy,
} from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  durationGroupsOptions,
  durationOptions,
  statisticsYearBoundsOptions,
  type DurationGroup,
  type StatisticsFilters,
} from "#/routes/statistics/-queries";
import { groupFilterValues } from "#/routes/statistics/-search";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { decimal, integer } from "#/shared/lib/intl/numbers";

import { histogramBins, summarise, type DurationSummary } from "./summary";

const bem = BEMHelper("duration-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

const figure = (value: number) => decimal.format(value);

/** The most groups the box plot shows; the table lists every group. */
export const boxPlotLimit = 10;

export interface DurationStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
  measure: DurationMeasure;
}

/** How long sets took, overall and for each group. */
export function DurationStatistics(props: DurationStatisticsProps) {
  return (
    <div {...bem()}>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => JSON.stringify(props)}
            errorComponent={durationErrors[props.measure]}
            onCatch={(error) => console.error("Could not load duration statistics.", error)}
          >
            <Suspense
              fallback={
                <div {...bem({ element: "loading" })}>
                  <LoadingIndicator label={copy.duration.loading(props.measure)} />
                </div>
              }
            >
              <DurationData {...props} />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    </div>
  );
}

/** Each measure's error state, defined once so boundaries don't remount it. */
const durationErrors: Record<DurationMeasure, (props: ErrorComponentProps) => ReactNode> = {
  gb: (props) => <DurationError {...props} measure="gb" />,
  ic: (props) => <DurationError {...props} measure="ic" />,
  ship: (props) => <DurationError {...props} measure="ship" />,
  delay: (props) => <DurationError {...props} measure="delay" />,
  vendors: (props) => <DurationError {...props} measure="vendors" />,
};

function DurationError({ reset, measure }: ErrorComponentProps & { measure: DurationMeasure }) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.duration.error(measure)}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.duration.retry}
        </Button>
      }
    />
  );
}

function DurationData({ filters, years, groupBy, measure }: DurationStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const shownYears = statisticsYears(years, bounds);
  const selection = { ...filters, ...statisticsDateRange(shownYears, bounds) };
  const [overall, groups] = useSuspenseQueries({
    queries: [
      durationOptions({ supabase, selection, measure }),
      durationGroupsOptions({ supabase, selection, measure, groupBy }),
    ],
  });
  useFetchErrorSnackbar({
    failed: overall.isRefetchError || groups.isRefetchError,
    errorUpdatedAt: Math.max(overall.errorUpdatedAt, groups.errorUpdatedAt),
    message: copy.duration.refreshError(measure),
    retryLabel: copy.duration.retry,
    retry: () => Promise.all([overall.refetch(), groups.refetch()]),
  });

  const { durations, unmeasured } = overall.data;
  const summary = summarise(durations);
  if (!summary) {
    // Sets that match but can't be measured need explaining, not the filters loosening.
    return unmeasured > 0 ? (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>timer_off</MdSymbol>}
        title={copy.duration.unmeasurable(measure)}
        supporting={copy.duration.summary.unmeasured(measure, unmeasured)}
        headingLevel={2}
      />
    ) : (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.duration.empty}
        supporting={copy.duration.emptyHelp}
        headingLevel={2}
      />
    );
  }

  const yearRange = copy.filters.years.range(...shownYears);
  return (
    <>
      <Card variant="outlined" {...bem({ element: "card" })}>
        <div {...bem({ element: "header" })}>
          <div {...bem({ element: "heading" })}>
            <h2>{copy.duration.summary.heading(measure)}</h2>
            <p>{copy.duration.summary.total(summary.count)}</p>
          </div>
        </div>
        <DurationHistogram
          measure={measure}
          bins={histogramBins(durations)}
          yearRange={yearRange}
        />
        <SummaryFigures measure={measure} summary={summary} />
        {(unmeasured > 0 || copy.duration.summary.note(measure)) && (
          <p {...bem({ element: "note" })}>
            {[
              copy.duration.summary.note(measure),
              unmeasured > 0 && copy.duration.summary.unmeasured(measure, unmeasured),
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
      </Card>
      <BreakdownCard
        measure={measure}
        groupBy={groupBy}
        groups={groups.data}
        chosen={groupFilterValues(groupBy, filters)}
        start={Math.min(0, summary.min)}
        edge={histogramBins(durations).at(-1)?.value ?? summary.max}
        median={summary.median}
        yearRange={yearRange}
      />
    </>
  );
}

interface SummaryFiguresProps {
  measure: DurationMeasure;
  summary: DurationSummary;
}

function SummaryFigures({ measure, summary }: SummaryFiguresProps) {
  const figures = [
    { label: copy.duration.summary.mean, value: copy.duration.value(measure, summary.mean) },
    { label: copy.duration.summary.median, value: copy.duration.value(measure, summary.median) },
    { label: copy.duration.summary.mode, value: copy.duration.value(measure, summary.mode) },
    {
      label: copy.duration.summary.range,
      value: copy.duration.summary.rangeValue(measure, summary.min, summary.max),
    },
    ...(summary.deviation === undefined
      ? []
      : [
          {
            label: copy.duration.summary.deviation,
            value: copy.duration.value(measure, summary.deviation),
          },
        ]),
  ];
  return (
    <dl {...bem({ element: "figures" })} aria-label={copy.duration.summary.figures}>
      {figures.map(({ label, value }) => (
        <div key={label} {...bem({ element: "figure" })}>
          <dt {...bem({ element: "figure-label" })}>{label}</dt>
          <dd {...bem({ element: "figure-value" })}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface BreakdownCardProps {
  measure: DurationMeasure;
  groupBy: StatisticsGroupBy;
  /** Every group, largest first. */
  groups: ReadonlyArray<DurationGroup>;
  /** Groups the reader chose in the filters, in their order. */
  chosen: ReadonlyArray<string>;
  /** Where the box plot's axis starts: zero, or the shortest duration when it's negative. */
  start: number;
  /** Where the box plot's axis ends, matching the histogram's final bar. */
  edge: number;
  /** The median of every set, which the box plot marks to compare groups with. */
  median: number;
  yearRange: string;
}

/**
 * The groups the box plot shows: the chosen ones in their order if they all fit, or else the
 * largest. Removing one group from a filter that starts with them all chooses every other group.
 */
function plottedGroups(groups: ReadonlyArray<DurationGroup>, chosen: ReadonlyArray<string>) {
  const byValue = new Map(groups.map((group) => [group.value, group]));
  const picked =
    chosen.length > 0 && chosen.length <= boxPlotLimit
      ? chosen.flatMap((value) => {
          const group = byValue.get(value);
          return group ? [group] : [];
        })
      : groups;
  return picked.slice(0, boxPlotLimit);
}

function BreakdownCard({
  measure,
  groupBy,
  groups,
  chosen,
  start,
  edge,
  median,
  yearRange,
}: BreakdownCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  // Every measured set can lack a known group, such as a manufacturer.
  if (groups.length === 0) {
    return (
      <Card variant="outlined" {...bem({ element: "card" })}>
        <h2>{copy.duration.breakdown.heading(measure, groupBy)}</h2>
        <EmptyState
          backdrop={emptyBackdrop}
          icon={<MdSymbol>timer_off</MdSymbol>}
          title={copy.duration.breakdown.emptyGroups(groupBy)}
          headingLevel={3}
        />
      </Card>
    );
  }
  const plotted = plottedGroups(groups, chosen);
  const help = [
    view === "chart" &&
      plotted.length < groups.length &&
      copy.duration.breakdown.limited(groupBy, plotted.length),
    view === "chart" &&
      plotted.some(({ durations }) => (durations.at(-1) ?? 0) > edge) &&
      copy.duration.breakdown.clamped(measure, edge),
    copy.duration.breakdown.note(groupBy),
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: view })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.duration.breakdown.heading(measure, groupBy)}</h2>
          {help && <p>{help}</p>}
        </div>
        <ButtonGroup
          variant="connected"
          size="extra-small"
          aria-label={copy.duration.breakdown.views.label}
          {...bem({ element: "views" })}
        >
          {(["chart", "table"] as const).map((option) => (
            <Button
              key={option}
              color="outlined"
              selected={option === view}
              onClick={() => setView(option)}
              icon={
                <MdSymbol registered>{copy.duration.breakdown.views.options[option].icon}</MdSymbol>
              }
            >
              {copy.duration.breakdown.views.options[option].label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {view === "chart" ? (
        <DurationBoxPlot
          measure={measure}
          groupBy={groupBy}
          groups={plotted}
          start={start}
          edge={edge}
          median={median}
          yearRange={yearRange}
        />
      ) : (
        <DataTable
          caption={copy.duration.breakdown.caption(measure, groupBy)}
          hideCaption
          data={groups.flatMap(({ value, durations }) => {
            const summary = summarise(durations);
            return summary ? [{ value, ...summary }] : [];
          })}
          columns={groupColumns(measure, groupBy)}
          options={groupTableOptions}
          pageSize={10}
          stickyHeader
        />
      )}
    </Card>
  );
}

interface GroupRow extends DurationSummary {
  value: string;
}

const groupHelper = createDataTableColumnHelper<GroupRow>();
const groupTableOptions = { initialState: { sorting: [{ id: "count", desc: true }] } };

function groupColumns(measure: DurationMeasure, groupBy: StatisticsGroupBy) {
  return groupHelper.columns([
    groupHelper.accessor("value", {
      header: copy.filters.groupBy.options[groupBy],
      sortFn: "collated",
    }),
    groupHelper.accessor("count", {
      header: copy.duration.breakdown.sets,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
    groupHelper.group({
      id: "durations",
      header: copy.duration.unit(measure),
      columns: groupHelper.columns([
        groupHelper.accessor("median", {
          header: copy.duration.summary.median,
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => figure(info.getValue()),
        }),
        groupHelper.accessor("mean", {
          header: copy.duration.summary.mean,
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => figure(info.getValue()),
        }),
        groupHelper.accessor("mode", {
          header: copy.duration.summary.mode,
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => figure(info.getValue()),
        }),
        groupHelper.accessor((row) => row.max - row.min, {
          id: "range",
          header: copy.duration.summary.range,
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) =>
            info.row.original.min === info.row.original.max
              ? figure(info.row.original.min)
              : `${figure(info.row.original.min)}–${figure(info.row.original.max)}`,
        }),
        groupHelper.accessor((row) => row.deviation ?? 0, {
          id: "deviation",
          header: copy.duration.summary.deviation,
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) =>
            info.row.original.deviation === undefined ? "–" : figure(info.row.original.deviation),
        }),
      ]),
    }),
  ]);
}
