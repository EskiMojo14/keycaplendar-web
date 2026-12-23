import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MdSymbol } from "#/shared/components/symbol";
import { TabNav, TabPanels, InternalLinkTab } from "#/shared/components/tabs";

import { panelId, tabs, type Tab } from "./-constants";
import * as copy from "./-copy";

const iconMotion: Partial<Record<Tab, string>> = { shipped: "shipped", timelines: "timeline" };

export const Route = createFileRoute("/statistics")({
  staticData: { appBar: { title: copy.title, tabs: <StatisticsTabs /> } },
  component: StatisticsLayout,
});

// oxlint-disable-next-line react/only-export-components
function StatisticsTabs() {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabs.map((tab) => (
        <InternalLinkTab
          key={tab}
          to={`/statistics/${tab}`}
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
function StatisticsLayout() {
  return (
    <TabPanels id={panelId}>
      <Outlet />
    </TabPanels>
  );
}
