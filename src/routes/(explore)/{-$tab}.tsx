import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { Fab } from "#/shared/components/buttons/fab/index.tsx";
import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

import exploreCss from "./-explore.css?url";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});
const panelId = "explore-tab-content";

export const Route = createFileRoute("/(explore)/{-$tab}")({
  params: {
    parse: parseParams(paramsSchema),
  },
  head: () => ({ links: [{ rel: "stylesheet", href: exploreCss }] }),
  staticData: {
    appBar: {
      title: (
        <span className="explore-wordmark">
          <img src="/logo.svg" alt="" width={40} height={45} />
          <span>KeycapLendar</span>
        </span>
      ),
      tabs: <ExploreTabs />,
    },
    fab: (
      <Fab
        tooltip="Create keyset"
        tooltipOpts={{ placement: "end" }}
        tooltipAsLabel
        icon={<MdSymbol>add</MdSymbol>}
      />
    ),
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function ExploreTabs() {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/{-$tab}"
          from="/{-$tab}"
          params={({ tab: currTab }) => ({
            tab: option === "calendar" && currTab === undefined ? undefined : option,
          })}
          data-tabs-alias={option === "calendar" ? "/" : undefined}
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
  const { tab = "calendar" } = Route.useParams();
  return <TabPanels id={panelId}>{tab}</TabPanels>;
}
