import { createFileRoute } from "@tanstack/react-router";

import { DurationStatistics } from "#/routes/statistics/-components/duration-statistics";
import * as copy from "#/routes/statistics/-copy";
import {
  durationGroupsOptions,
  durationOptions,
  shippedGroupsOptions,
  shippedOptions,
  statisticsYearBoundsOptions,
} from "#/routes/statistics/-queries";
import { filtersFromSearch, selectionFromSearch } from "#/routes/statistics/-search";
import { ShippingStatistics } from "#/routes/statistics/shipping/-components/shipping-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import chartTooltipCss from "#/routes/statistics/-components/chart-tooltip/index.css?url";
import boxPlotCss from "#/routes/statistics/-components/duration-box-plot/index.css?url";
import histogramCss from "#/routes/statistics/-components/duration-histogram/index.css?url";
import durationCss from "#/routes/statistics/-components/duration-statistics/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import shippedChartCss from "#/routes/statistics/shipping/-components/shipped-chart/index.css?url";
import shippingCss from "#/routes/statistics/shipping/-components/shipping-statistics/index.css?url";
import dataTableCss from "#/shared/components/data-table/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

export const Route = createFileRoute("/statistics/shipping/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, supabase }, deps }) => {
    const preload = async () => {
      const bounds = await queryClient.query({
        ...statisticsYearBoundsOptions(supabase),
        staleTime: "static",
      });
      const selection = selectionFromSearch(deps, bounds);
      const { groupBy, shipping: measure } = deps;
      await promiseAllKeyed({
        shipped: queryClient.query({
          ...shippedOptions({ supabase, selection }),
          staleTime: "static",
        }),
        shippedGroups: queryClient.query({
          ...shippedGroupsOptions({ supabase, selection, groupBy }),
          staleTime: "static",
        }),
        durations: queryClient.query({
          ...durationOptions({ supabase, selection, measure }),
          staleTime: "static",
        }),
        durationGroups: queryClient.query({
          ...durationGroupsOptions({ supabase, selection, measure, groupBy }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload shipping statistics.", error);
      // The statistics boundaries retry in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata.shipping,
      canonicalPath: "/statistics/shipping",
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
        { rel: "stylesheet", href: shippingCss },
        { rel: "stylesheet", href: shippedChartCss },
        { rel: "stylesheet", href: durationCss },
        { rel: "stylesheet", href: histogramCss },
        { rel: "stylesheet", href: boxPlotCss },
        { rel: "stylesheet", href: chartTooltipCss },
      ],
    };
  },
  component: ShippingRoute,
});

// oxlint-disable-next-line react/only-export-components
function ShippingRoute() {
  const search = Route.useSearch();
  const filters = filtersFromSearch(search);
  const years = { from: search.from, to: search.to };
  return (
    <ShippingStatistics filters={filters} years={years} groupBy={search.groupBy}>
      <DurationStatistics
        filters={filters}
        years={years}
        groupBy={search.groupBy}
        measure={search.shipping}
      />
    </ShippingStatistics>
  );
}
