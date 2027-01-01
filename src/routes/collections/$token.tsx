import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute, notFound, stripSearchParams } from "@tanstack/react-router";

import { collectionResultsOptions } from "#/routes/(keysets)/-collection-queries";
import { CollectionCreator } from "#/routes/(keysets)/-components/collection-creator";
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
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { sharedCollectionOptions } from "#/shared/lib/keysets/collections";
import { pageMetadata } from "#/shared/lib/metadata";
import { promiseAllKeyed } from "#/utils";

import * as copy from "./-copy";

import creatorStyles from "#/routes/(keysets)/-components/collection-creator/index.css?url";

export const Route = createFileRoute("/collections/$token")({
  validateSearch: keysetResultsSearchSchema,
  search: { middlewares: [stripSearchParams(keysetResultsSearchDefaults)] },
  loaderDeps: ({ search }) => keysetResultsSelection(search),
  loader: async ({
    context: { queryClient, supabase, account },
    params: { token },
    deps,
    preload,
  }) => {
    // The CDN can serve a copy for a day, but a link must stop working when its owner says so.
    preventSharedCaching();
    const options = collectionResultsOptions({
      supabase,
      accountId: account?.id ?? null,
      source: { shareToken: token },
      ...deps,
    });
    const { collection, palettes } = await promiseAllKeyed({
      collection: queryClient.query(sharedCollectionOptions(supabase, token)),
      palettes: loadKeysetResults({ queryClient, options, preload }),
    });
    if (!collection) throw notFound();
    return { ...collection, palettes };
  },
  head: ({ loaderData, matches, params: { token } }) => {
    const metadata = pageMetadata({
      title: loaderData?.name,
      description: copy.description,
      canonicalPath: `/collections/${token}`,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: creatorStyles },
        ...keysetResultsLinks({ palettes: loaderData?.palettes, matches }),
      ],
    };
  },
  staticData: {
    pane: true,
    contentWidth: "wide",
    appBar: {
      title: <SharedCollectionTitle />,
      updatesLink: true,
      actions: <SharedCollectionSort />,
    },
  },
  component: SharedCollectionPage,
});

// oxlint-disable-next-line react/only-export-components
function SharedCollectionTitle() {
  // The app bar also renders while the page is pending, before it has loader data.
  return Route.useMatch({ select: ({ loaderData }) => loaderData?.name });
}

// oxlint-disable-next-line react/only-export-components
function SharedCollectionSort() {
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
function SharedCollectionPage() {
  const { token } = Route.useParams();
  const { creator, icon } = Route.useLoaderData();
  const search = Route.useSearch();
  const { supabase, account } = Route.useRouteContext();
  return (
    <Pane className="search-page">
      <CollectionCreator creator={creator} />
      <KeysetResults
        options={collectionResultsOptions({
          supabase,
          accountId: account?.id ?? null,
          source: { shareToken: token },
          ...keysetResultsSelection(search),
        })}
        label={copy.resultsLabel}
        empty={
          <EmptyState
            backdrop={materialShape("Puffy")}
            icon={<CollectionSymbol icon={icon} />}
            title={copy.emptyTitle}
          />
        }
      />
    </Pane>
  );
}
