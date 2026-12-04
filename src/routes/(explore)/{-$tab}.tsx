import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { pageMetadata } from "#/shared/lib/metadata";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

import exploreCss from "./-explore.css?url";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});
const parseExploreParams = parseParams(paramsSchema);
const panelId = "explore-tab-content";
const backdrop = materialShape("Cookie4Sided");

export const Route = createFileRoute("/(explore)/{-$tab}")({
  params: {
    parse: (params) => parseExploreParams(params),
  },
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
      title: (
        <span className="explore-wordmark">
          <img src="/logo.svg" alt="" width={40} height={45} />
          <span>{copy.title}</span>
        </span>
      ),
      actions: (
        <IconButton
          type="button"
          aria-label={copy.sortLabel}
          tooltip={copy.sortLabel}
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={<MdSymbol>sort</MdSymbol>}
        />
      ),
      tabs: <ExploreTabs />,
    },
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
  return (
    <TabPanels id={panelId}>
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol canFill={copy.tabs.tab[tab].canFill}>{copy.tabs.tab[tab].icon}</MdSymbol>}
        title={copy.panel[tab]}
      />
    </TabPanels>
  );
}
