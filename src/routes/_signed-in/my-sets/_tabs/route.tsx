import { createFileRoute, Outlet, stripSearchParams } from "@tanstack/react-router";

import {
  keysetResultsSearchDefaults,
  keysetResultsSearchSchema,
} from "#/routes/(keysets)/-components/keyset-results/search";
import { tabsSchema } from "#/routes/_signed-in/my-sets/-constants";
import * as copy from "#/routes/_signed-in/my-sets/-copy";
import { Pane } from "#/shared/components/pane/pane";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";

import tabTransitionStyles from "#/routes/_signed-in/my-sets/-tab-transitions.css?url";

const panelId = "my-sets-tab-content";

export const Route = createFileRoute("/_signed-in/my-sets/_tabs")({
  // Collections has no use for these, but keeps them so that they survive a visit to it.
  validateSearch: keysetResultsSearchSchema,
  search: { middlewares: [stripSearchParams(keysetResultsSearchDefaults)] },
  head: () => ({ links: [{ rel: "stylesheet", href: tabTransitionStyles }] }),
  staticData: {
    pane: true,
    contentWidth: "wide",
    appBar: { title: copy.title, tabs: <MySetsTabs />, updatesLink: true },
  },
  component: MySetsLayout,
});

// oxlint-disable-next-line react/only-export-components
function MySetsTabs() {
  const search = Route.useSearch();
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/my-sets/$tab"
          params={{ tab: option }}
          search={search}
          data-icon-motion={option === "favorites" ? "favorites" : undefined}
          icon={<MdSymbol registered>{copy.tabs.tab[option].icon}</MdSymbol>}
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
      <InternalLinkTab
        to="/my-sets/collections"
        search={search}
        icon={<MdSymbol>collections_bookmark</MdSymbol>}
      >
        {copy.tabs.collections}
      </InternalLinkTab>
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function MySetsLayout() {
  return (
    <Pane>
      <TabPanels id={panelId} className="my-sets-panels">
        <Outlet />
      </TabPanels>
    </Pane>
  );
}
