import { createFileRoute } from "@tanstack/react-router";

import { DurationStatistics } from "#/routes/statistics/-components/duration-statistics";
import * as copy from "#/routes/statistics/-copy";
import {
  durationGroupsOptions,
  durationOptions,
  regionsOptions,
  statisticsYearBoundsOptions,
  vendorsOptions,
} from "#/routes/statistics/-queries";
import { filtersFromSearch, selectionFromSearch } from "#/routes/statistics/-search";
import { VendorStatistics } from "#/routes/statistics/vendors/-components/vendor-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import chartTooltipCss from "#/routes/statistics/-components/chart-tooltip/index.css?url";
import boxPlotCss from "#/routes/statistics/-components/duration-box-plot/index.css?url";
import histogramCss from "#/routes/statistics/-components/duration-histogram/index.css?url";
import durationCss from "#/routes/statistics/-components/duration-statistics/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import regionsChartCss from "#/routes/statistics/vendors/-components/regions-chart/index.css?url";
import vendorCss from "#/routes/statistics/vendors/-components/vendor-statistics/index.css?url";
import dataTableCss from "#/shared/components/data-table/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

const measure = "vendors";

export const Route = createFileRoute("/statistics/vendors/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, supabase }, deps }) => {
    const preload = async () => {
      const bounds = await queryClient.query({
        ...statisticsYearBoundsOptions(supabase),
        staleTime: "static",
      });
      const selection = selectionFromSearch(deps, bounds);
      await promiseAllKeyed({
        durations: queryClient.query({
          ...durationOptions({ supabase, selection, measure }),
          staleTime: "static",
        }),
        durationGroups: queryClient.query({
          ...durationGroupsOptions({ supabase, selection, measure, groupBy: deps.groupBy }),
          staleTime: "static",
        }),
        regions: queryClient.query({
          ...regionsOptions({ supabase, selection }),
          staleTime: "static",
        }),
        vendors: queryClient.query({
          ...vendorsOptions({ supabase, selection }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload vendor statistics.", error);
      // The statistics boundaries retry in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata.vendors,
      canonicalPath: "/statistics/vendors",
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        // The layout shows the filter sheet beside every view.
        { rel: "stylesheet", href: filterSheetCss },
        { rel: "stylesheet", href: catalogueFilterCss },
        { rel: "stylesheet", href: filterControlsCss },
        { rel: "stylesheet", href: dataTableCss },
        { rel: "stylesheet", href: vendorCss },
        { rel: "stylesheet", href: regionsChartCss },
        { rel: "stylesheet", href: durationCss },
        { rel: "stylesheet", href: histogramCss },
        { rel: "stylesheet", href: boxPlotCss },
        { rel: "stylesheet", href: chartTooltipCss },
      ],
    };
  },
  component: VendorsRoute,
});

// oxlint-disable-next-line react/only-export-components
function VendorsRoute() {
  const search = Route.useSearch();
  const filters = filtersFromSearch(search);
  const years = { from: search.from, to: search.to };
  return (
    <VendorStatistics filters={filters} years={years}>
      <DurationStatistics
        filters={filters}
        years={years}
        groupBy={search.groupBy}
        measure={measure}
      />
    </VendorStatistics>
  );
}
