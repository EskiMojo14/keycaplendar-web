import { createFileRoute } from "@tanstack/react-router";
import { useId, use } from "react";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { wait } from "#/utils";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});

export const Route = createFileRoute("/(explore)/{-$tab}")({
  params: {
    parse: parseParams(paramsSchema),
  },
  loader: () => ({
    globalPromise: wait(1000),
    innerPromise: wait(2000),
  }),
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function Suspend({ promise }: { promise: Promise<void> }) {
  use(promise);
  return null;
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab = "calendar" } = Route.useParams();
  const { globalPromise, innerPromise } = Route.useLoaderData();
  const panelId = useId();
  return (
    <div>
      <Suspend promise={globalPromise} />
      <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
        {tabsSchema.options.map((option) => (
          <InternalLinkTab
            key={option}
            to="/{-$tab}"
            from="/{-$tab}"
            params={({ tab: currTab }) => ({
              tab: option === "calendar" && currTab === undefined ? undefined : option,
            })}
            icon={<MdSymbol>{copy.tabs.tab[option].icon}</MdSymbol>}
          >
            {copy.tabs.tab[option].label}
          </InternalLinkTab>
        ))}
      </TabNav>
      <TabPanels id={panelId}>
        <Suspend promise={innerPromise} />
        {tab}
      </TabPanels>
    </div>
  );
}
