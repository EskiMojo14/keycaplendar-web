import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";
import { use } from "react";
import * as v from "valibot";

import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { TabNav, TabPanels, InternalLinkTab } from "#/shared/components/tabs";
import { pageMetadata } from "#/shared/lib/metadata";
import { wait } from "#/utils";
import { parseParams } from "#/utils/route";

import { tabsSchema, type Tab } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const parseStatisticsParams = parseParams(paramsSchema);
const panelId = "statistics-tab-content";
const backdrop = materialShape("Clover4Leaf");
const iconMotion: Partial<Record<Tab, string>> = { shipped: "shipped", timelines: "timeline" };

const promiseCache = new Map<string, Promise<void>>();

export const Route = createFileRoute("/statistics/$tab")({
  params: {
    // Wrapping the parser preserves the narrowed parameter type in route inference.
    parse: (params) => parseStatisticsParams(params),
  },
  loader: ({ params: { tab } }) => ({
    slowPromise: promiseCache.getOrInsertComputed(tab, () => wait(3000)),
  }),
  head: ({ params: { tab } }) =>
    pageMetadata({ ...copy.metadata[tab], canonicalPath: `/statistics/${tab}` }),
  staticData: { appBar: { title: copy.title, tabs: <StatisticsTabs /> } },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function StatisticsTabs() {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/statistics/$tab"
          params={{ tab: option }}
          data-icon-motion={iconMotion[option]}
          icon={
            <MdSymbol registered canFill={copy.tabs.tab[option].canFill}>
              {copy.tabs.tab[option].icon}
            </MdSymbol>
          }
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function Suspend() {
  const { slowPromise } = Route.useLoaderData();
  use(slowPromise);
  return null;
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  return (
    <TabPanels id={panelId}>
      <Suspend />
      <EmptyState
        backdrop={backdrop}
        icon={
          <MdSymbol registered canFill={copy.tabs.tab[tab].canFill}>
            {copy.tabs.tab[tab].icon}
          </MdSymbol>
        }
        title={copy.panel[tab]}
      />
    </TabPanels>
  );
}
