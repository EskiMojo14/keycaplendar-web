import { createFileRoute } from "@tanstack/react-router";

import * as copy from "#/routes/statistics/-copy";
import {
  statisticsYearBoundsOptions,
  statusGroupsOptions,
  statusTotalsOptions,
} from "#/routes/statistics/-queries";
import { filtersFromSearch, selectionFromSearch } from "#/routes/statistics/-search";
import { StatusStatistics } from "#/routes/statistics/status/-components/status-statistics";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import filterSheetCss from "#/routes/statistics/-components/statistics-filter-sheet/index.css?url";
import statusBarCss from "#/routes/statistics/status/-components/status-bar/index.css?url";
import statusCss from "#/routes/statistics/status/-components/status-statistics/index.css?url";
import dataTableCss from "#/shared/components/data-table/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";

export const Route = createFileRoute("/statistics/status/")({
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
        groups: queryClient.query({
          ...statusGroupsOptions({ supabase, selection, groupBy: deps.groupBy }),
          staleTime: "static",
        }),
      });
    };
    const loading = preload().catch((error: unknown) => {
      console.error("Could not preload status statistics.", error);
      // The statistics boundary retries in the browser, so later visitors must not share this render.
      preventSharedCaching();
    });
    // Browser loads must not wait: the filter sheet shows a change only once the navigation commits,
    // and the statistics boundary shows its own loading indicator.
    if (typeof window === "undefined") await loading;
  },
  head: () => {
    const metadata = pageMetadata({ ...copy.metadata.status, canonicalPath: "/statistics/status" });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        // The layout shows the filter sheet beside every view.
        { rel: "stylesheet", href: filterSheetCss },
        { rel: "stylesheet", href: catalogueFilterCss },
        { rel: "stylesheet", href: filterControlsCss },
        { rel: "stylesheet", href: dataTableCss },
        { rel: "stylesheet", href: statusCss },
        { rel: "stylesheet", href: statusBarCss },
      ],
    };
  },
  component: StatusRoute,
});

// oxlint-disable-next-line react/only-export-components
function StatusRoute() {
  const search = Route.useSearch();
  return (
    <StatusStatistics
      filters={filtersFromSearch(search)}
      years={{ from: search.from, to: search.to }}
      groupBy={search.groupBy}
    />
  );
}
