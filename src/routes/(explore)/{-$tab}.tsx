import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav } from "#/shared/components/tabs/index.tsx";
import { pageMetadata } from "#/shared/lib/metadata";
import { parseParams } from "#/utils/route";

import { panelId, tabsSchema } from "./-constants";
import * as copy from "./-copy";
import { ExploreContent, ExploreFiltersAction, ExploreFiltersProvider } from "./-explore-content";

import exploreCss from "./-explore.css?url";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});
const parseExploreParams = parseParams(paramsSchema);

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
    Wrap: ExploreFiltersProvider,
    appBar: {
      title: (
        <span className="explore-wordmark">
          <img src="/logo.svg" alt="" width={40} height={45} />
          <span>{copy.title}</span>
        </span>
      ),
      actions: <ExploreFiltersAction />,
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
  return <ExploreContent tab={tab} />;
}
