import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { TabNav, TabPanels, InternalLinkTab } from "#/shared/components/tabs/index.tsx";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const panelId = "statistics-tab-content";

export const Route = createFileRoute("/statistics/$tab")({
  params: {
    parse: parseParams(paramsSchema),
  },
  staticData: { appBar: { title: "Statistics", tabs: <StatisticsTabs /> } },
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
          icon={<MdSymbol>{copy.tabs.tab[option].icon}</MdSymbol>}
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  return <TabPanels id={panelId}>{tab}</TabPanels>;
}
