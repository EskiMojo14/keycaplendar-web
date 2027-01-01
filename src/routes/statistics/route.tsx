import { createFileRoute, Outlet, stripSearchParams, useMatches } from "@tanstack/react-router";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol";
import { TabNav, TabPanels, InternalLinkTab } from "#/shared/components/tabs";

import {
  StatisticsFilterSheet,
  type StatisticsViewChoice,
} from "./-components/statistics-filter-sheet";
import { StatisticsFiltersAction } from "./-components/statistics-filters-action";
import { StatisticsPage } from "./-components/statistics-page";
import {
  durationMeasureSchema,
  shippingMeasureSchema,
  panelId,
  tabs,
  timelineCategorySchema,
  type Tab,
} from "./-constants";
import * as copy from "./-copy";
import type { StatisticsFilters } from "./-queries";
import {
  filtersFromSearch,
  isModified,
  showsGroups,
  statisticsSearchDefaults,
  statisticsSearchSchema,
  type StatisticsSearch,
} from "./-search";

import statisticsBoundaryCss from "./-components/statistics-boundary/index.css?url";
import statisticsPageCss from "./-components/statistics-page/index.css?url";

const iconMotion: Partial<Record<Tab, string>> = { shipping: "shipped", timelines: "timeline" };

export const Route = createFileRoute("/statistics")({
  validateSearch: statisticsSearchSchema,
  search: { middlewares: [stripSearchParams(statisticsSearchDefaults)] },
  head: () => ({
    links: [
      { rel: "stylesheet", href: statisticsPageCss },
      { rel: "stylesheet", href: statisticsBoundaryCss },
    ],
  }),
  staticData: {
    pane: true,
    contentWidth: "wide",
    // The views share the filter sheet, so it stays open between them.
    singlePage: true,
    appBar: {
      title: copy.title,
      actions: <StatisticsFilters />,
      tabs: <StatisticsTabs />,
      updatesLink: true,
    },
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

/** Whether a view is open, and so takes filters. */
function useFilterable() {
  return useStatisticsTab() !== undefined;
}

function choiceOptions(options: Record<string, { label: string; icon: string }>) {
  return Object.entries(options).map(([value, option]) => ({ value, ...option }));
}

/** The view's own setting, such as which date Timelines count by, if it has one. */
function viewChoice(
  tab: Tab | undefined,
  search: StatisticsSearch,
): StatisticsViewChoice | undefined {
  switch (tab) {
    case "timelines":
      return {
        heading: copy.timelines.categories.label,
        value: search.timeline,
        options: choiceOptions(copy.timelines.categories.options),
      };
    case "duration":
      return {
        heading: copy.duration.measures.label,
        value: search.duration,
        options: choiceOptions(copy.duration.measures.options),
      };
    case "shipping":
      return {
        heading: copy.duration.measures.label,
        value: search.shipping,
        options: choiceOptions(copy.shipping.measures),
      };
    default:
      return undefined;
  }
}

/** The search params a view choice sets. */
function choiceSearch(tab: Tab | undefined, value: string): Partial<StatisticsSearch> {
  switch (tab) {
    case "timelines":
      return { timeline: v.parse(timelineCategorySchema, value) };
    case "duration":
      return { duration: v.parse(durationMeasureSchema, value) };
    case "shipping":
      return { shipping: v.parse(shippingMeasureSchema, value) };
    default:
      return {};
  }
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
  const tab = useStatisticsTab();
  if (!useFilterable()) return null;
  return <StatisticsFiltersAction modified={isModified(search, tab)} />;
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
            choice={viewChoice(tab, search)}
            onChoiceChange={(value) => {
              // The charts animate to the new data, so the pane doesn't crossfade too.
              void navigate({
                to: viewPath,
                search: (previous) => ({ ...previous, ...choiceSearch(tab, value) }),
                replace: true,
                resetScroll: false,
                viewTransition: false,
              }).catch((error: unknown) => console.error("Could not change view.", error));
            }}
            groupBy={showsGroups(tab) ? search.groupBy : undefined}
            onGroupByChange={(groupBy) => updateSearch({ groupBy }, "grouping")}
            filters={filtersFromSearch(search)}
            onFiltersChange={(filters) => updateSearch(filters, "statistics filters")}
            modified={isModified(search, tab)}
            onReset={() => {
              void navigate({
                to: viewPath,
                // Each view's own choice is a view setting, not a filter. A grouping this view
                // doesn't offer is kept for those that do.
                search: ({ timeline, duration, shipping, groupBy }) => ({
                  timeline,
                  duration,
                  shipping,
                  ...(!showsGroups(tab) && { groupBy }),
                }),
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
