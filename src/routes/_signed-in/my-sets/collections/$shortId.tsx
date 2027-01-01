import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute, notFound, stripSearchParams } from "@tanstack/react-router";

import { collectionResultsOptions } from "#/routes/(keysets)/-collection-queries";
import { CollectionSymbol } from "#/routes/(keysets)/-components/collection-symbol";
import { KeysetResults } from "#/routes/(keysets)/-components/keyset-results";
import {
  keysetResultsSearchDefaults,
  keysetResultsSearchSchema,
  keysetResultsSelection,
} from "#/routes/(keysets)/-components/keyset-results/search";
import { KeysetResultsSort } from "#/routes/(keysets)/-components/keyset-results/sort";
import { keysetResultsLinks, loadKeysetResults } from "#/routes/(keysets)/-load-results";
import { EmptyState } from "#/shared/components/empty-state";
import { Pane } from "#/shared/components/pane/pane";
import { collectionOptions } from "#/shared/lib/keysets/collections";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import { CollectionBack } from "./-components/back";
import * as copy from "./-copy";

export const Route = createFileRoute("/_signed-in/my-sets/collections/$shortId")({
  validateSearch: keysetResultsSearchSchema,
  search: { middlewares: [stripSearchParams(keysetResultsSearchDefaults)] },
  loaderDeps: ({ search }) => keysetResultsSelection(search),
  loader: async ({
    context: { queryClient, supabase, account },
    params: { shortId },
    deps,
    preload,
  }) => {
    const accountId = account.id;
    const options = collectionResultsOptions({
      supabase,
      accountId,
      source: { collection: shortId },
      ...deps,
    });
    const { collection, palettes } = await promiseAllKeyed({
      collection: queryClient.query(collectionOptions({ supabase, accountId }, shortId)),
      palettes: loadKeysetResults({ queryClient, options, preload }),
    });
    if (!collection) throw notFound();
    return { ...collection, palettes };
  },
  head: ({ loaderData, matches, params: { shortId } }) => {
    const metadata = pageMetadata({
      title: loaderData?.name,
      description: copy.description,
      canonicalPath: `/my-sets/collections/${shortId}`,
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
  staticData: {
    pane: true,
    contentWidth: "wide",
    appBar: {
      title: <CollectionTitle />,
      navigation: <CollectionBack />,
      actions: <CollectionSort />,
    },
  },
  component: CollectionPage,
});

// oxlint-disable-next-line react/only-export-components
function CollectionTitle() {
  // The app bar also renders while the page is pending, before it has loader data.
  return Route.useMatch({ select: ({ loaderData }) => loaderData?.name });
}

// oxlint-disable-next-line react/only-export-components
function CollectionSort() {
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
function CollectionPage() {
  const { shortId } = Route.useParams();
  const { icon } = Route.useLoaderData();
  const search = Route.useSearch();
  const { supabase, account } = Route.useRouteContext();
  return (
    <Pane className="search-page">
      <KeysetResults
        options={collectionResultsOptions({
          supabase,
          accountId: account.id,
          source: { collection: shortId },
          ...keysetResultsSelection(search),
        })}
        label={copy.resultsLabel}
        empty={
          <EmptyState
            backdrop={materialShape("Puffy")}
            icon={<CollectionSymbol icon={icon} />}
            title={copy.emptyTitle}
            supporting={copy.emptySupporting}
          />
        }
      />
    </Pane>
  );
}
