import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingSchema,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortBySchema } from "#/routes/(keysets)/-components/keyset-sort";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav } from "#/shared/components/tabs";
import { Wordmark } from "#/shared/components/wordmark";
import { pageMetadata } from "#/shared/lib/metadata";
import { sortDirSchema } from "#/shared/lib/sort";
import { parseParams } from "#/utils/route";

import { ExploreContent, ExploreFiltersAction } from "./-components/explore-content";
import { defaultExploreSortDir, exploreSortDefaults, panelId, tabsSchema } from "./-constants";
import * as copy from "./-copy";

import exploreCss from "./-components/explore-content/index.css?url";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});
const parseExploreParams = parseParams(paramsSchema);
const searchSchema = v.looseObject({
  sortBy: v.fallback(v.optional(keysetSortBySchema), undefined),
  sortDir: v.optional(sortDirSchema),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
});

export const Route = createFileRoute("/(keysets)/(explore)/{-$tab}")({
  params: {
    parse: (params) => parseExploreParams(params),
  },
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  head: ({ params: { tab = "calendar" } }) => {
    const canonicalPath = tab === "calendar" ? "/" : `/${tab}`;
    const metadata = pageMetadata({ ...copy.metadata[tab], canonicalPath });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: exploreCss }],
    };
  },
  staticData: {
    appBar: {
      title: <Wordmark />,
      actions: <ExploreFiltersAction />,
      tabs: <ExploreTabs />,
    },
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function ExploreTabs() {
  const search = Route.useSearch();
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/{-$tab}"
          from="/{-$tab}"
          search={search}
          params={({ tab: currTab }) => ({
            tab: option === "calendar" && currTab === undefined ? undefined : option,
          })}
          data-tabs-alias={option === "calendar" ? "/" : undefined}
          data-icon-motion={
            option === "previous" || option === "timeline" || option === "archive"
              ? option
              : undefined
          }
          icon={
            <>
              <MdSymbol canFill={copy.tabs.tab[option].canFill}>
                {copy.tabs.tab[option].icon}
              </MdSymbol>
              {option === "previous" && <MdSymbol canFill={false}>history</MdSymbol>}
            </>
          }
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab = "calendar" } = Route.useParams();
  const defaults = exploreSortDefaults[tab];
  const search = Route.useSearch();
  const sortBy = search.sortBy ?? defaults.sortBy;
  const defaultSortDir = defaultExploreSortDir(tab, sortBy);
  const { sortDir = defaultSortDir, groupBy = defaultKeysetGrouping(sortBy) } = search;
  const navigate = Route.useNavigate();

  return (
    <ExploreContent
      tab={tab}
      sortBy={sortBy}
      sortDir={sortDir}
      groupBy={groupBy}
      onSortChange={(next) => {
        const nextDefaultSortDir = defaultExploreSortDir(tab, next.sortBy);
        void navigate({
          search: (previous) => ({
            ...previous,
            sortBy: next.sortBy === defaults.sortBy ? undefined : next.sortBy,
            sortDir: next.sortDir === nextDefaultSortDir ? undefined : next.sortDir,
            groupBy:
              (previous.sortBy ?? defaults.sortBy) === next.sortBy ? previous.groupBy : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update the sort order.", error));
      }}
      onGroupByChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, groupBy: next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update grouping.", error));
      }}
    />
  );
}
