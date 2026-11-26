import { createFileRoute } from "@tanstack/react-router";
import { useId } from "react";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: tabsSchema,
});

export const Route = createFileRoute("/(signed-in)/my-sets/$tab")({
  params: {
    parse: parseParams(paramsSchema),
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  const panelId = useId();
  return (
    <div>
      <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
        {tabsSchema.options.map((option) => (
          <InternalLinkTab
            key={option}
            to="/my-sets/$tab"
            params={{ tab: option }}
            icon={<MdSymbol>{copy.tabs.tab[option].icon}</MdSymbol>}
          >
            {copy.tabs.tab[option].label}
          </InternalLinkTab>
        ))}
      </TabNav>
      <TabPanels id={panelId}>{tab}</TabPanels>
    </div>
  );
}
