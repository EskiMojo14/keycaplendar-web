import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";
import * as v from "valibot";

import { keysetSortBySchema, keysetSortOptions } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { SortModal } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";
import { pageMetadata } from "#/shared/lib/metadata";
import { sortParamsEntries } from "#/shared/lib/sort";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";
import { savedSetsOptions } from "./-queries";
import { MySetsResults } from "./-results";

import resultsStyles from "#/routes/(keysets)/search/-results.css?url";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const parseMySetsParams = parseParams(paramsSchema);
const panelId = "my-sets-tab-content";
const searchSchema = v.looseObject({
  ...sortParamsEntries(v.optional(v.fallback(keysetSortBySchema, "name"), "name")),
});

export const Route = createFileRoute("/(keysets)/_signed-in/my-sets/$tab")({
  params: {
    parse: (params) => parseMySetsParams(params),
  },
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  loaderDeps: ({ search }) => ({ sortBy: search.sortBy, sortDir: search.sortDir }),
  loader: async ({ context: { queryClient, supabase, account }, params: { tab }, deps }) => {
    await queryClient
      .query({ ...savedSetsOptions(supabase, account.id, tab, deps), staleTime: "static" })
      .catch(noop);
  },
  head: ({ params: { tab } }) => {
    const metadata = pageMetadata({
      ...copy.metadata[tab],
      canonicalPath: `/my-sets/${tab}`,
      noIndex: true,
    });
    return { ...metadata, links: [...metadata.links, { rel: "stylesheet", href: resultsStyles }] };
  },
  staticData: {
    appBar: {
      title: copy.title,
      actions: <MySetsSort />,
      tabs: <MySetsTabs />,
    },
  },
  component: RouteComponent,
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
          icon={<MdSymbol>{copy.tabs.tab[option].icon}</MdSymbol>}
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function MySetsSort() {
  const { sortBy, sortDir } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();
  const [selection, setSelection] = useOptimistic({ sortBy, sortDir });
  return (
    <SortModal
      {...selection}
      label={sortCopy.sortLabel}
      sortByLabel={sortCopy.sort.sortBy}
      orderLabel={sortCopy.sort.order}
      options={keysetSortOptions}
      onChange={(next) =>
        startTransition(async () => {
          setSelection(next);
          try {
            await navigate({
              search: (previous) => ({ ...previous, ...next }),
              replace: true,
              resetScroll: false,
              viewTransition: false,
            });
          } catch (error) {
            console.error("Could not update the sort order.", error);
          }
        })
      }
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  const { sortBy, sortDir } = Route.useSearch();
  const { account, supabase } = Route.useRouteContext();
  return (
    <TabPanels id={panelId}>
      <MySetsResults
        tab={tab}
        accountId={account.id}
        supabase={supabase}
        sort={{ sortBy, sortDir }}
      />
    </TabPanels>
  );
}
