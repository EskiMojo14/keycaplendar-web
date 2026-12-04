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

const paramsSchema = v.object({
  tab: tabsSchema,
});
const parseMySetsParams = parseParams(paramsSchema);
const panelId = "my-sets-tab-content";
const backdrop = materialShape("Puffy");

export const Route = createFileRoute("/_signed-in/my-sets/$tab")({
  params: {
    parse: (params) => parseMySetsParams(params),
  },
  head: ({ params: { tab } }) =>
    pageMetadata({ ...copy.metadata[tab], canonicalPath: `/my-sets/${tab}`, noIndex: true }),
  staticData: {
    appBar: {
      title: copy.title,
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
      tabs: <MySetsTabs />,
    },
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function MySetsTabs() {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/my-sets/$tab"
          params={{ tab: option }}
          data-icon-motion={option === "favorites" ? "favorites" : undefined}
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
  return (
    <TabPanels id={panelId}>
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>{copy.tabs.tab[tab].icon}</MdSymbol>}
        title={copy.panel[tab]}
      />
    </TabPanels>
  );
}
