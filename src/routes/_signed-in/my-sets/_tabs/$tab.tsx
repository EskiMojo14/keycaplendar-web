import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { keysetResultsSelection } from "#/routes/(keysets)/-components/keyset-results/search";
import { KeysetResultsSort } from "#/routes/(keysets)/-components/keyset-results/sort";
import { keysetResultsLinks, loadKeysetResults } from "#/routes/(keysets)/-load-results";
import { MySetsResults } from "#/routes/_signed-in/my-sets/-components/results";
import { tabsSchema } from "#/routes/_signed-in/my-sets/-constants";
import * as copy from "#/routes/_signed-in/my-sets/-copy";
import { savedSetsOptions } from "#/routes/_signed-in/my-sets/-queries";
import { pageMetadata } from "#/shared/lib/metadata";
import { parseParams } from "#/utils/route";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const parseMySetsParams = parseParams(paramsSchema);

export const Route = createFileRoute("/_signed-in/my-sets/_tabs/$tab")({
  params: {
    parse: (params) => parseMySetsParams(params),
  },
  loaderDeps: ({ search }) => keysetResultsSelection(search),
  loader: async ({
    context: { queryClient, supabase, account },
    params: { tab },
    deps,
    preload,
  }) => {
    const options = savedSetsOptions({
      supabase,
      accountId: account.id,
      category: tab,
      ...deps,
    });
    return { palettes: await loadKeysetResults({ queryClient, options, preload }) };
  },
  head: ({ params: { tab }, loaderData, matches }) => {
    const metadata = pageMetadata({
      ...copy.metadata[tab],
      canonicalPath: `/my-sets/${tab}`,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        ...keysetResultsLinks({ palettes: loaderData?.palettes, matches }),
      ],
    };
  },
  staticData: { appBar: { actions: <MySetsSort /> } },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function MySetsSort() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <KeysetResultsSort
      search={search}
      onSearchChange={(update) =>
        navigate({
          search: (previous) => ({ ...previous, ...update(previous) }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        })
      }
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  const search = Route.useSearch();
  const { account, supabase } = Route.useRouteContext();
  // Tab-specific identity prevents shared cards from moving between panels.
  return (
    <MySetsResults
      key={tab}
      tab={tab}
      accountId={account.id}
      supabase={supabase}
      {...keysetResultsSelection(search)}
    />
  );
}
