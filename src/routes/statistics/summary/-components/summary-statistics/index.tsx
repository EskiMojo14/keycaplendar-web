import { materialShape } from "@kyralabs/m3e-shapes";
import {
  hashKey,
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQueries,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { DurationHistogram } from "#/routes/statistics/-components/duration-histogram";
import {
  histogramBins,
  summarise,
} from "#/routes/statistics/-components/duration-statistics/summary";
import { statisticsDateRange, statisticsYears, type Tab } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  durationOptions,
  shippedOptions,
  statisticsYearBoundsOptions,
  statusTotalsOptions,
  timelineOptions,
  type StatisticsFilters,
} from "#/routes/statistics/-queries";
import { StatusBar } from "#/routes/statistics/status/-components/status-bar";
import { SummaryMonths } from "#/routes/statistics/summary/-components/summary-months";
import { monthCounts } from "#/routes/statistics/summary/-components/summary-months/months";
import { Button, InternalLinkButton } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { keysetStatusChartColor } from "#/shared/constants/keyset-status";
import { integer, percent } from "#/shared/lib/intl/numbers";
import { Constants } from "#types/supabase";

const bem = BEMHelper("summary-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

const statuses = Constants.public.Enums.keyset_status;

export interface SummaryStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
}

/** Headline figures and compact charts for the selection, each linking to its tab. */
export function SummaryStatistics(props: SummaryStatisticsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify(props)}
          errorComponent={SummaryError}
          onCatch={(error) => console.error("Could not load summary statistics.", error)}
        >
          <Suspense
            fallback={
              <div {...bem({ element: "loading" })}>
                <LoadingIndicator label={copy.summary.loading} />
              </div>
            }
          >
            <SummaryData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function SummaryError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.summary.error}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.summary.retry}
        </Button>
      }
    />
  );
}

function SummaryData({ filters, years }: SummaryStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const shownYears = statisticsYears(years, bounds);
  const dateRange = statisticsDateRange(shownYears, bounds);
  const selection = { ...filters, ...dateRange };
  const timeline = timelineOptions({ supabase, selection, category: "gb" });
  // Every set in the same years, so the monthly chart's range doesn't depend on the filters.
  const catalogueTimeline = timelineOptions({ supabase, selection: dateRange, category: "gb" });
  // Without filters both timelines are the same query, which must only be listed once.
  const filtered = hashKey(timeline.queryKey) !== hashKey(catalogueTimeline.queryKey);
  const queries = useSuspenseQueries({
    queries: [
      statusTotalsOptions({ supabase, selection }),
      shippedOptions({ supabase, selection }),
      durationOptions({ supabase, selection, measure: "gb" }),
      durationOptions({ supabase, selection, measure: "delay" }),
      durationOptions({ supabase, selection, measure: "ship" }),
      timeline,
      // An optional item would lose every result's type, so `filtered` guards reading its result.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      ...((filtered ? [catalogueTimeline] : []) as [typeof catalogueTimeline]),
    ],
  });
  const [
    totalsQuery,
    shippedQuery,
    gbQuery,
    delayQuery,
    shipQuery,
    timelineQuery,
    filteredCatalogueQuery,
  ] = queries;
  const catalogueTimelineQuery = filtered ? filteredCatalogueQuery : timelineQuery;
  useFetchErrorSnackbar({
    failed: queries.some((query) => query.isRefetchError),
    errorUpdatedAt: Math.max(...queries.map((query) => query.errorUpdatedAt)),
    message: copy.summary.refreshError,
    retryLabel: copy.summary.retry,
    retry: () => Promise.all(queries.map((query) => query.refetch())),
  });
  const totals = totalsQuery.data;
  const shipped = shippedQuery.data;

  const counts = new Map(totals.map(({ status, keysets }) => [status, keysets]));
  const total = totals.reduce((sum, { keysets }) => sum + keysets, 0);
  if (total === 0) {
    return (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.summary.empty}
        supporting={copy.summary.emptyHelp}
        headingLevel={2}
      />
    );
  }

  // Only the months leave out sets without a GB end, which the overall totals include.
  const endedShipped = shipped.months.reduce((sum, month) => sum + month.shipped, 0);
  const ended = shipped.months.reduce((sum, month) => sum + month.unshipped, endedShipped);
  const gbSummary = summarise(gbQuery.data.durations);
  const delaySummary = summarise(delayQuery.data.durations);
  const { months } = timelineQuery.data;
  const yearRange = copy.filters.years.range(...shownYears);
  const statusRows = statuses.map((status) => ({ status, keysets: counts.get(status) ?? 0 }));

  return (
    <div {...bem()}>
      <Card variant="outlined" {...bem({ element: "card" })}>
        <h2>{copy.summary.figures.heading}</h2>
        <dl {...bem({ element: "figures" })}>
          <Figure label={copy.summary.figures.sets} value={integer.format(total)} />
          <Figure
            label={copy.summary.figures.live}
            value={integer.format(counts.get("ongoing") ?? 0)}
          />
          <Figure
            label={copy.summary.figures.shipped}
            value={ended ? percent.format(endedShipped / ended) : undefined}
            note={ended ? copy.summary.figures.shippedFrom(ended) : undefined}
          />
          <Figure
            label={copy.summary.figures.gbLength}
            value={gbSummary && copy.duration.value("gb", gbSummary.median)}
            note={gbSummary && copy.summary.figures.measuredFrom(gbSummary.count)}
          />
          <Figure
            label={copy.summary.figures.delay}
            value={delaySummary && copy.duration.value("delay", delaySummary.median)}
            note={delaySummary && copy.summary.figures.measuredFrom(delaySummary.count)}
          />
        </dl>
      </Card>
      <SummaryCard tab="status" heading={copy.status.totals.heading}>
        <StatusBar counts={statusRows} />
        <ul {...bem({ element: "legend" })} aria-label={copy.summary.statusLegend}>
          {statusRows.map(({ status, keysets }) => (
            <li key={status} {...bem({ element: "legend-item" })}>
              <span
                {...bem({ element: "swatch" })}
                style={{ backgroundColor: keysetStatusChartColor(status) }}
              />
              {copy.statusLabels[status]}
              <span {...bem({ element: "legend-count" })}>{integer.format(keysets)}</span>
            </li>
          ))}
        </ul>
      </SummaryCard>
      <SummaryCard tab="timelines" heading={copy.timelines.months.heading("gb")}>
        {months.length ? (
          <SummaryMonths
            months={monthCounts(months, catalogueTimelineQuery.data.months)}
            yearRange={yearRange}
          />
        ) : (
          <p>{copy.summary.months.empty}</p>
        )}
      </SummaryCard>
      <SummaryCard tab="shipping" heading={copy.duration.summary.heading("ship")}>
        {shipQuery.data.durations.length ? (
          <DurationHistogram
            measure="ship"
            bins={histogramBins(shipQuery.data.durations)}
            yearRange={yearRange}
            median={summarise(shipQuery.data.durations)?.median}
          />
        ) : (
          <p>{copy.duration.unmeasurable("ship")}</p>
        )}
      </SummaryCard>
    </div>
  );
}

interface FigureProps {
  label: string;
  /** The figure, or `undefined` when no sets give one, which leaves the figure out. */
  value: string | undefined;
  note?: string;
}

function Figure({ label, value, note }: FigureProps) {
  if (value === undefined) return null;
  return (
    <div {...bem({ element: "figure" })}>
      <dt {...bem({ element: "figure-label" })}>{label}</dt>
      <dd {...bem({ element: "figure-value" })}>{value}</dd>
      {note && <dd {...bem({ element: "figure-note" })}>{note}</dd>}
    </div>
  );
}

/** The search params each card's link sets, so its tab opens on the matching view. */
const moreSearch = {
  status: {},
  shipping: { shipping: "ship" },
  timelines: { timeline: "gb" },
} as const;

interface SummaryCardProps {
  tab: Exclude<Tab, "summary" | "duration" | "vendors">;
  heading: string;
  children: ReactNode;
}

function SummaryCard({ tab, heading, children }: SummaryCardProps) {
  return (
    <Card variant="outlined" {...bem({ element: "card" })}>
      <div {...bem({ element: "header" })}>
        <h2>{heading}</h2>
        <InternalLinkButton
          color="text"
          to={`/statistics/${tab}`}
          search={(previous) => ({ ...previous, ...moreSearch[tab] })}
        >
          {copy.summary.more(tab)}
        </InternalLinkButton>
      </div>
      {children}
    </Card>
  );
}
