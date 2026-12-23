import { createFileRoute, Outlet, stripSearchParams, useMatches } from "@tanstack/react-router";

import { MdSymbol } from "#/shared/components/symbol";
import { TabNav, TabPanels, InternalLinkTab } from "#/shared/components/tabs";

import { StatisticsFilterSheet } from "./-components/statistics-filter-sheet";
import { StatisticsFiltersAction } from "./-components/statistics-filters-action";
import { StatisticsPage } from "./-components/statistics-page";
import { builtTabs, panelId, tabs, type Tab } from "./-constants";
import * as copy from "./-copy";
import type { StatisticsFilters } from "./-queries";
import {
  filtersFromSearch,
  isModified,
  statisticsSearchDefaults,
  statisticsSearchSchema,
  type StatisticsSearch,
} from "./-search";

import statisticsPageCss from "./-components/statistics-page/index.css?url";

const iconMotion: Partial<Record<Tab, string>> = { shipped: "shipped", timelines: "timeline" };

export const Route = createFileRoute("/statistics")({
  validateSearch: statisticsSearchSchema,
  search: { middlewares: [stripSearchParams(statisticsSearchDefaults)] },
  head: () => ({ links: [{ rel: "stylesheet", href: statisticsPageCss }] }),
  staticData: {
    contentWidth: "wide",
    // The views share the filter sheet, so it stays open between them.
    singlePage: true,
    appBar: { title: copy.title, actions: <StatisticsFilters />, tabs: <StatisticsTabs /> },
  },
  component: StatisticsLayout,
});

/**
 * The statistics view being shown, if any. It comes from the committed matches rather than the
 * location, which changes as soon as a navigation starts, while this view is still on screen.
 */
function useStatisticsTab() {
  return useMatches({
    select: (matches) =>
      tabs.find((tab) => matches.some(({ routeId }) => routeId === `/statistics/${tab}/`)),
  });
}

/** Whether the current view is built, and so takes filters. */
function useFilterable() {
  const tab = useStatisticsTab();
  return tab !== undefined && builtTabs.has(tab);
}

/** The path that keeps the current view when filters change, rather than opening the layout. */
function useCurrentViewPath() {
  const tab = useStatisticsTab() ?? tabs[0];
  return `/statistics/${tab}` as const;
}

// oxlint-disable-next-line react/only-export-components
function StatisticsTabs() {
  const search = Route.useSearch();
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabs.map((tab) => (
        <InternalLinkTab
          key={tab}
          to={`/statistics/${tab}`}
          search={search}
          // The link carries the current search params, which lag a search change by a render.
          activeOptions={{ includeSearch: false }}
          data-icon-motion={iconMotion[tab]}
          icon={
            <MdSymbol registered canFill={copy.tabs.tab[tab].canFill}>
              {copy.tabs.tab[tab].icon}
            </MdSymbol>
          }
        >
          {copy.tabs.tab[tab].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function StatisticsFilters() {
  const search = Route.useSearch();
  if (!useFilterable()) return null;
  return <StatisticsFiltersAction modified={isModified(search)} />;
}

// oxlint-disable-next-line react/only-export-components
function StatisticsLayout() {
  const filterable = useFilterable();
  const tab = useStatisticsTab();
  const viewPath = useCurrentViewPath();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const updateSearch = (
    next: StatisticsFilters & Partial<Pick<StatisticsSearch, "from" | "to" | "groupBy">>,
    description: string,
  ) => {
    void navigate({
      to: viewPath,
      search: (previous) => ({ ...previous, ...next }),
      replace: true,
      resetScroll: false,
      viewTransition: false,
    }).catch((error: unknown) => console.error(`Could not update ${description}.`, error));
  };

  return (
    <StatisticsPage
      sheet={
        filterable ? (
          <StatisticsFilterSheet
            years={{ from: search.from, to: search.to }}
            onYearsChange={(years) => updateSearch(years, "years")}
            timeline={tab === "timelines" ? search.timeline : undefined}
            onTimelineChange={(timeline) => {
              // The charts animate to the new data, so the pane doesn't crossfade too.
              void navigate({
                to: viewPath,
                search: (previous) => ({ ...previous, timeline }),
                replace: true,
                resetScroll: false,
                viewTransition: false,
              }).catch((error: unknown) => console.error("Could not change timeline.", error));
            }}
            groupBy={search.groupBy}
            onGroupByChange={(groupBy) => updateSearch({ groupBy }, "grouping")}
            filters={filtersFromSearch(search)}
            onFiltersChange={(filters) => updateSearch(filters, "statistics filters")}
            modified={isModified(search)}
            onReset={() => {
              void navigate({
                to: viewPath,
                // Timelines' choice of date is a view setting, not a filter.
                search: ({ timeline }) => ({ timeline }),
                replace: true,
                resetScroll: false,
                viewTransition: false,
              }).catch((error: unknown) =>
                console.error("Could not reset statistics filters.", error),
              );
            }}
          />
        ) : undefined
      }
    >
      <TabPanels id={panelId}>
        <Outlet />
      </TabPanels>
    </StatisticsPage>
  );
}
