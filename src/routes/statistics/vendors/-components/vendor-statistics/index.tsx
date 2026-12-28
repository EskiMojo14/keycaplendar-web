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
import { statisticsDateRange, statisticsYears } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import {
  durationOptions,
  regionsOptions,
  statisticsYearBoundsOptions,
  vendorsOptions,
  type RegionCount,
  type StatisticsFilters,
  type VendorCount,
} from "#/routes/statistics/-queries";
import { RegionsChart } from "#/routes/statistics/vendors/-components/regions-chart";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { Card } from "#/shared/components/card";
import { DataTable } from "#/shared/components/data-table";
import { createDataTableColumnHelper } from "#/shared/components/data-table/table";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { integer } from "#/shared/lib/intl/numbers";

const bem = BEMHelper("vendor-statistics");
const rootRouteApi = getRouteApi("__root__");
const errorBackdrop = materialShape("Cookie4Sided");
const emptyBackdrop = materialShape("Puffy");

/** How many regions the chart shows before leaving the rest to the table. */
export const regionLimit = 12;

export interface VendorStatisticsProps {
  filters: StatisticsFilters;
  /** The chosen first and last years, if any. */
  years: { from?: number; to?: number };
  /** Shown before the region and vendor cards when any sets match, such as vendors per set. */
  children?: ReactNode;
}

/** Where the filtered sets are listed, and by which vendors. */
export function VendorStatistics(props: VendorStatisticsProps) {
  return (
    <div {...bem()}>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => JSON.stringify({ ...props, children: undefined })}
            errorComponent={VendorError}
            onCatch={(error) => console.error("Could not load vendor statistics.", error)}
          >
            <Suspense
              fallback={
                <div {...bem({ element: "loading" })}>
                  <LoadingIndicator label={copy.vendors.loading} />
                </div>
              }
            >
              <VendorData {...props} />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    </div>
  );
}

function VendorError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.vendors.error}
      headingLevel={2}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.vendors.retry}
        </Button>
      }
    />
  );
}

function VendorData({ filters, years, children }: VendorStatisticsProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const bounds = useSuspenseQuery(statisticsYearBoundsOptions(supabase)).data;
  const shownYears = statisticsYears(years, bounds);
  const selection = { ...filters, ...statisticsDateRange(shownYears, bounds) };
  const [perSet, regions, vendors] = useSuspenseQueries({
    queries: [
      // Vendors per set counts every matching set, so it says whether any match.
      durationOptions({ supabase, selection, measure: "vendors" }),
      regionsOptions({ supabase, selection }),
      vendorsOptions({ supabase, selection }),
    ],
  });
  const empty = perSet.data.durations.length + perSet.data.unmeasured === 0;
  // The vendors per set card reports its own failures, but isn't there when no sets match.
  const reported = empty ? [perSet, regions, vendors] : [regions, vendors];
  useFetchErrorSnackbar({
    failed: reported.some((query) => query.isRefetchError),
    errorUpdatedAt: Math.max(...reported.map((query) => query.errorUpdatedAt)),
    message: copy.vendors.refreshError,
    retryLabel: copy.vendors.retry,
    retry: () => Promise.all(reported.map((query) => query.refetch())),
  });

  if (empty) {
    return (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>filter_alt_off</MdSymbol>}
        title={copy.vendors.empty}
        supporting={copy.vendors.emptyHelp}
        headingLevel={2}
      />
    );
  }

  return (
    <>
      {children}
      <RegionsCard regions={regions.data} yearRange={copy.filters.years.range(...shownYears)} />
      <VendorsCard vendors={vendors.data} />
    </>
  );
}

interface RegionsCardProps {
  /** Every region, the most sets first. */
  regions: Array<RegionCount>;
  yearRange: string;
}

function RegionsCard({ regions, yearRange }: RegionsCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const limited = regions.length > regionLimit;
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: view })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.vendors.regions.heading}</h2>
          <p>
            {[copy.vendors.regions.note, limited && copy.vendors.regions.limited(regionLimit)]
              .filter(Boolean)
              .join(" ")}
          </p>
        </div>
        <ButtonGroup
          variant="connected"
          size="extra-small"
          aria-label={copy.vendors.views.label}
          {...bem({ element: "views" })}
        >
          {(["chart", "table"] as const).map((option) => (
            <Button
              key={option}
              color="outlined"
              selected={option === view}
              onClick={() => setView(option)}
              icon={<MdSymbol registered>{copy.vendors.views.options[option].icon}</MdSymbol>}
            >
              {copy.vendors.views.options[option].label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {regions.length === 0 ? (
        <p>{copy.vendors.regions.empty}</p>
      ) : view === "chart" ? (
        <RegionsChart regions={regions.slice(0, regionLimit)} yearRange={yearRange} />
      ) : (
        <DataTable
          caption={copy.vendors.regions.caption}
          hideCaption
          data={regions}
          columns={regionColumns}
          options={countTableOptions}
          pageSize={10}
          stickyHeader
        />
      )}
    </Card>
  );
}

const countTableOptions = { initialState: { sorting: [{ id: "keysets", desc: true }] } };

const regionHelper = createDataTableColumnHelper<RegionCount>();
const regionColumns = regionHelper.columns([
  regionHelper.accessor("region", { header: copy.vendors.regions.region, sortFn: "collated" }),
  regionHelper.accessor("keysets", {
    header: copy.vendors.sets,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  regionHelper.accessor("vendors", {
    header: copy.vendors.regions.vendors,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
]);

function VendorsCard({ vendors }: { vendors: Array<VendorCount> }) {
  return (
    <Card variant="outlined" {...bem({ element: "card", modifier: "table" })}>
      <div {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.vendors.top.heading}</h2>
        </div>
      </div>
      <DataTable
        caption={copy.vendors.top.caption}
        hideCaption
        data={vendors}
        columns={vendorColumns}
        options={countTableOptions}
        pageSize={10}
        stickyHeader
      />
    </Card>
  );
}

const vendorHelper = createDataTableColumnHelper<VendorCount>();
const vendorColumns = vendorHelper.columns([
  vendorHelper.accessor("vendor", { header: copy.vendors.top.vendor, sortFn: "collated" }),
  vendorHelper.accessor("keysets", {
    header: copy.vendors.sets,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
  vendorHelper.accessor("regions", {
    header: copy.vendors.top.regions,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { numeric: true },
    cell: (info) => integer.format(info.getValue()),
  }),
]);
