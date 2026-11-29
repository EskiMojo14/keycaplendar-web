import { createFileRoute, redirect } from "@tanstack/react-router";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { isSignedIn } from "#/shared/lib/auth";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const panelId = "my-sets-tab-content";

export const Route = createFileRoute("/(signed-in)/my-sets/$tab")({
  params: {
    parse: parseParams(paramsSchema),
  },
  beforeLoad: async () => {
    if (!(await isSignedIn())) {
      throw redirect({ to: "/sign-in" });
    }
  },
  staticData: {
    appBar: { title: "My Sets", tabs: <MySetsTabs /> },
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
