import { createFileRoute } from "@tanstack/react-router";

import * as copy from "#/routes/statistics/-copy";
import {
  durationGroupsOptions,
  durationOptions,
  statisticsYearBoundsOptions,
} from "#/routes/statistics/-queries";
import { filtersFromSearch, selectionFromSearch } from "#/routes/statistics/-search";
import { DurationStatistics } from "#/routes/statistics/duration/-components/duration-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import chartTooltipCss from "#/routes/statistics/-components/chart-tooltip/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import boxPlotCss from "#/routes/statistics/duration/-components/duration-box-plot/index.css?url";
import histogramCss from "#/routes/statistics/duration/-components/duration-histogram/index.css?url";
import durationCss from "#/routes/statistics/duration/-components/duration-statistics/index.css?url";
import dataTableCss from "#/shared/components/data-table/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

export const Route = createFileRoute("/statistics/duration/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, supabase }, deps }) => {
    const preload = async () => {
      const bounds = await queryClient.query({
        ...statisticsYearBoundsOptions(supabase),
        staleTime: "static",
      });
      const selection = selectionFromSearch(deps, bounds);
      await promiseAllKeyed({
        overall: queryClient.query({
          ...durationOptions({ supabase, selection, measure: deps.duration }),
          staleTime: "static",
        }),
        groups: queryClient.query({
          ...durationGroupsOptions({
            supabase,
            selection,
            measure: deps.duration,
            groupBy: deps.groupBy,
          }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload duration statistics.", error);
      // The statistics boundary retries in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata.duration,
      canonicalPath: "/statistics/duration",
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        // The layout shows the filter sheet on built views.
        { rel: "stylesheet", href: filterSheetCss },
        { rel: "stylesheet", href: catalogueFilterCss },
        { rel: "stylesheet", href: filterControlsCss },
        { rel: "stylesheet", href: dataTableCss },
        { rel: "stylesheet", href: durationCss },
        { rel: "stylesheet", href: histogramCss },
        { rel: "stylesheet", href: boxPlotCss },
        { rel: "stylesheet", href: chartTooltipCss },
      ],
    };
  },
  component: DurationRoute,
});

// oxlint-disable-next-line react/only-export-components
function DurationRoute() {
  const search = Route.useSearch();
  return (
    <DurationStatistics
      filters={filtersFromSearch(search)}
      years={{ from: search.from, to: search.to }}
      groupBy={search.groupBy}
      measure={search.duration}
    />
  );
}
