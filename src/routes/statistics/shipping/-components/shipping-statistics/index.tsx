import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  statisticsDateRange,
  statisticsYears,
  type StatisticsGroupBy,
} from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  shippedGroupsOptions,
  shippedOptions,
  statisticsYearBoundsOptions,
  type ShippedGroup,
  type ShippedMonth,
  type StatisticsFilters,
} from "#/routes/statistics/-queries";
import { ShippedChart } from "#/routes/statistics/shipping/-components/shipped-chart";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("shipping-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

const integer = new Intl.NumberFormat("en-GB");
const monthYear = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export interface ShippingStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  groupBy: StatisticsGroupBy;
  /** Shown after the shipping cards when any sets match, such as how long they took to ship. */
  children?: ReactNode;
}

/** How many sets have shipped, by GB-end month and for each group. */
export function ShippingStatistics(props: ShippingStatisticsProps) {
  return (
    <div {...bem()}>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => JSON.stringify({ ...props, children: undefined })}
            errorComponent={ShippingError}
            onCatch={(error) => console.error("Could not load shipping statistics.", error)}
          >
            <Suspense
              fallback={
                <div {...bem({ element: "loading" })}>
                  <LoadingIndicator label={copy.shipping.loading} />
                </div>
              }
            >
              <ShippingData {...props} />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    </div>
  );
}

function ShippingError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.shipping.error}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.shipping.retry}
        </Button>
      }
    />
  );
}

function ShippingData({ filters, years, groupBy, children }: ShippingStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const shownYears = statisticsYears(years, bounds);
  const selection = { ...filters, ...statisticsDateRange(shownYears, bounds) };
  const overall = useSuspenseQuery(shippedOptions({ supabase, selection }));
  const groups = useSuspenseQuery(shippedGroupsOptions({ supabase, selection, groupBy }));
  useFetchErrorSnackbar({
    failed: overall.isRefetchError || groups.isRefetchError,
    errorUpdatedAt: Math.max(overall.errorUpdatedAt, groups.errorUpdatedAt),
    message: copy.shipping.refreshError,
    retryLabel: copy.shipping.retry,
    retry: () => Promise.all([overall.refetch(), groups.refetch()]),
  });

  const { months, shipped, unshipped, noEnd, cancelled } = overall.data;
  if (shipped + unshipped === 0) {
    // Cancelled sets that match need explaining, not the filters loosening.
    return cancelled > 0 ? (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>event_busy</MdSymbol>}
        title={copy.shipping.allCancelled}
        supporting={copy.shipping.allCancelledHelp(cancelled)}
        headingLevel={2}
      />
    ) : (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.shipping.empty}
        supporting={copy.shipping.emptyHelp}
        headingLevel={2}
      />
    );
  }

  return (
    <>
      <MonthsCard
        months={months}
        shipped={shipped}
        unshipped={unshipped}
        noEnd={noEnd}
        yearRange={copy.filters.years.range(...shownYears)}
      />
      <GroupsCard groupBy={groupBy} groups={groups.data} />
      {children}
    </>
  );
}

interface MonthsCardProps {
  months: ReadonlyArray<ShippedMonth>;
  shipped: number;
  unshipped: number;
  noEnd: number;
  yearRange: string;
}

function MonthsCard({ months, shipped, unshipped, noEnd, yearRange }: MonthsCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const summary = copy.shipping.months.summary(shipped + unshipped, shipped);
  const note = [copy.shipping.months.cancelled, noEnd > 0 && copy.shipping.months.noEnd(noEnd)]
    .filter(Boolean)
    .join(" ");
  // Every set can lack a GB end, even when some have shipped.
  if (months.length === 0) {
    return (
      <Card variant="outlined" {...bem({ element: "card" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.shipping.months.heading}</h2>
          <p>{summary}</p>
        </div>
        <EmptyState
          backdrop={emptyBackdrop}
          icon={<MdSymbol>event_busy</MdSymbol>}
          title={copy.shipping.months.empty}
          headingLevel={3}
        />
        <p {...bem({ element: "note" })}>{note}</p>
      </Card>
    );
  }
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: view })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.shipping.months.heading}</h2>
          <p>{summary}</p>
        </div>
        <ButtonGroup
          variant="connected"
          size="extra-small"
          aria-label={copy.shipping.months.views.label}
          {...bem({ element: "views" })}
        >
          {(["chart", "table"] as const).map((option) => (
            <Button
              key={option}
              color="outlined"
              selected={option === view}
              onClick={() => setView(option)}
              icon={
                <MdSymbol registered>{copy.shipping.months.views.options[option].icon}</MdSymbol>
              }
            >
              {copy.shipping.months.views.options[option].label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {view === "chart" ? (
        <ShippedChart months={months} yearRange={yearRange} />
      ) : (
        <DataTable
          caption={copy.shipping.months.caption}
          hideCaption
          data={months.filter((month) => month.shipped + month.unshipped > 0)}
          columns={monthColumns}
          options={monthTableOptions}
          pageSize={10}
          stickyHeader
        />
      )}
      <p {...bem({ element: "note" })}>{note}</p>
    </Card>
  );
}

const monthHelper = createDataTableColumnHelper<ShippedMonth>();
const monthTableOptions = { initialState: { sorting: [{ id: "month", desc: true }] } };

const shareOf = ({ shipped, unshipped }: { shipped: number; unshipped: number }) =>
  shipped + unshipped ? shipped / (shipped + unshipped) : 0;

const monthColumns = monthHelper.columns([
  monthHelper.accessor("month", {
    header: copy.shipping.months.month,
    sortFn: "basic",
    sortDescFirst: true,
    cell: (info) => monthYear.format(new Date(info.getValue())),
  }),
  monthHelper.accessor("shipped", {
    header: copy.shipping.shipped,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  monthHelper.accessor("unshipped", {
    header: copy.shipping.unshipped,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  monthHelper.accessor((row) => row.shipped + row.unshipped, {
    id: "total",
    header: copy.shipping.months.total,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  monthHelper.accessor(shareOf, {
    id: "share",
    header: copy.shipping.groups.share,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => copy.shipping.share(info.getValue()),
  }),
]);

interface GroupsCardProps {
  groupBy: StatisticsGroupBy;
  /** Every group, largest first. */
  groups: Array<ShippedGroup>;
}

function GroupsCard({ groupBy, groups }: GroupsCardProps) {
  const note = copy.shipping.groups.note(groupBy);
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: "table" })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.shipping.groups.heading(groupBy)}</h2>
          {note && <p>{note}</p>}
        </div>
      </div>
      <DataTable
        caption={copy.shipping.groups.caption(groupBy)}
        hideCaption
        data={groups}
        columns={groupColumns(groupBy)}
        options={groupTableOptions}
        pageSize={10}
        stickyHeader
      />
    </Card>
  );
}

const groupHelper = createDataTableColumnHelper<ShippedGroup>();
const groupTableOptions = { initialState: { sorting: [{ id: "total", desc: true }] } };

function groupColumns(groupBy: StatisticsGroupBy) {
  return groupHelper.columns([
    groupHelper.accessor("value", {
      header: copy.filters.groupBy.options[groupBy],
      sortFn: "collated",
    }),
    groupHelper.accessor((row) => row.shipped + row.unshipped, {
      id: "total",
      header: copy.shipping.groups.sets,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
    groupHelper.accessor("shipped", {
      header: copy.shipping.shipped,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
    groupHelper.accessor("unshipped", {
      header: copy.shipping.unshipped,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => integer.format(info.getValue()),
    }),
    groupHelper.accessor(shareOf, {
      id: "share",
      header: copy.shipping.groups.share,
      sortFn: "basic",
      sortDescFirst: true,
      meta: { numeric: true },
      cell: (info) => copy.shipping.share(info.getValue()),
    }),
  ]);
}
