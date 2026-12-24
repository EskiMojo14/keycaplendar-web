import { createFileRoute } from "@tanstack/react-router";

import * as copy from "#/routes/statistics/-copy";
import {
  durationOptions,
  shippedOptions,
  statisticsYearBoundsOptions,
  statusTotalsOptions,
  timelineOptions,
} from "#/routes/statistics/-queries";
import { filtersFromSearch, selectionFromSearch } from "#/routes/statistics/-search";
import { SummaryStatistics } from "#/routes/statistics/summary/-components/summary-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import chartTooltipCss from "#/routes/statistics/-components/chart-tooltip/index.css?url";
import histogramCss from "#/routes/statistics/-components/duration-histogram/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import statusBarCss from "#/routes/statistics/status/-components/status-bar/index.css?url";
import monthsCss from "#/routes/statistics/summary/-components/summary-months/index.css?url";
import summaryCss from "#/routes/statistics/summary/-components/summary-statistics/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

export const Route = createFileRoute("/statistics/summary/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, supabase }, deps }) => {
    const preload = async () => {
      const bounds = await queryClient.query({
        ...statisticsYearBoundsOptions(supabase),
        staleTime: "static",
      });
      const selection = selectionFromSearch(deps, bounds);
      await promiseAllKeyed({
        totals: queryClient.query({
          ...statusTotalsOptions({ supabase, selection }),
          staleTime: "static",
        }),
        shipped: queryClient.query({
          ...shippedOptions({ supabase, selection }),
          staleTime: "static",
        }),
        timeline: queryClient.query({
          ...timelineOptions({ supabase, selection, category: "gb" }),
          staleTime: "static",
        }),
        // The monthly chart's range comes from every set in the same years.
        catalogueTimeline: queryClient.query({
          ...timelineOptions({
            supabase,
            selection: { from: selection.from, to: selection.to },
            category: "gb",
          }),
          staleTime: "static",
        }),
        gb: queryClient.query({
          ...durationOptions({ supabase, selection, measure: "gb" }),
          staleTime: "static",
        }),
        delay: queryClient.query({
          ...durationOptions({ supabase, selection, measure: "delay" }),
          staleTime: "static",
        }),
        ship: queryClient.query({
          ...durationOptions({ supabase, selection, measure: "ship" }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload summary statistics.", error);
      // The statistics boundary retries in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata.summary,
      canonicalPath: "/statistics/summary",
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        // The layout shows the filter sheet beside every view.
        { rel: "stylesheet", href: filterSheetCss },
        { rel: "stylesheet", href: catalogueFilterCss },
        { rel: "stylesheet", href: filterControlsCss },
        { rel: "stylesheet", href: summaryCss },
        { rel: "stylesheet", href: statusBarCss },
        { rel: "stylesheet", href: histogramCss },
        { rel: "stylesheet", href: monthsCss },
        { rel: "stylesheet", href: chartTooltipCss },
      ],
    };
  },
  component: SummaryRoute,
});

// oxlint-disable-next-line react/only-export-components
function SummaryRoute() {
  const search = Route.useSearch();
  return (
    <SummaryStatistics
      filters={filtersFromSearch(search)}
      years={{ from: search.from, to: search.to }}
    />
  );
}
