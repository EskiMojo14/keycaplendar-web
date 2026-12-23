import { createFileRoute } from "@tanstack/react-router";

import * as copy from "#/routes/statistics/-copy";
import {
  statisticsYearBoundsOptions,
  timelineGroupsOptions,
  timelineOptions,
} from "#/routes/statistics/-queries";
import {
  filtersFromSearch,
  groupFilterValues,
  selectionFromSearch,
} from "#/routes/statistics/-search";
import { breakdownLimit } from "#/routes/statistics/timelines/-components/timeline-breakdown/series";
import { TimelineStatistics } from "#/routes/statistics/timelines/-components/timeline-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import chartTooltipCss from "#/routes/statistics/-components/chart-tooltip/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import breakdownCss from "#/routes/statistics/timelines/-components/timeline-breakdown/index.css?url";
import heatmapCss from "#/routes/statistics/timelines/-components/timeline-heatmap/index.css?url";
import timelineCss from "#/routes/statistics/timelines/-components/timeline-statistics/index.css?url";
import dataTableCss from "#/shared/components/data-table/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

export const Route = createFileRoute("/statistics/timelines/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, supabase }, deps }) => {
    const preload = async () => {
      const bounds = await queryClient.query({
        ...statisticsYearBoundsOptions(supabase),
        staleTime: "static",
      });
      const selection = selectionFromSearch(deps, bounds);
      await promiseAllKeyed({
        timeline: queryClient.query({
          ...timelineOptions({ supabase, selection, category: deps.timeline }),
          staleTime: "static",
        }),
        groups: queryClient.query({
          ...timelineGroupsOptions({
            supabase,
            selection,
            category: deps.timeline,
            groupBy: deps.groupBy,
            limit: breakdownLimit(groupFilterValues(deps.groupBy, filtersFromSearch(deps))),
          }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload timeline statistics.", error);
      // The statistics boundary retries in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({
      ...copy.metadata.timelines,
      canonicalPath: "/statistics/timelines",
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
        { rel: "stylesheet", href: timelineCss },
        { rel: "stylesheet", href: heatmapCss },
        { rel: "stylesheet", href: breakdownCss },
        { rel: "stylesheet", href: chartTooltipCss },
      ],
    };
  },
  component: TimelinesRoute,
});

// oxlint-disable-next-line react/only-export-components
function TimelinesRoute() {
  const search = Route.useSearch();
  return (
    <TimelineStatistics
      filters={filtersFromSearch(search)}
      years={{ from: search.from, to: search.to }}
      groupBy={search.groupBy}
      category={search.timeline}
    />
  );
}
