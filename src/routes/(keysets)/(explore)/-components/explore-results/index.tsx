import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, useCallback, useContext, useDeferredValue, useMemo } from "react";

import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { exploreKeysetsOptions } from "#/routes/(keysets)/(explore)/-queries";
import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGridEntry, KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import * as searchCopy from "#/routes/(keysets)/search/-copy";
import { favouriteKeysetsOptions } from "#/routes/(keysets)/search/-queries";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

const backdrop = materialShape("Cookie4Sided");
const ResultItemsContext = createContext<ResultItemsProps | null>(null);
const rootRouteApi = getRouteApi("__root__");

export interface ExploreResultsProps {
  tab: Tab;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
}

export function ExploreResults(props: ExploreResultsProps) {
  const { account } = rootRouteApi.useRouteContext();
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify([account?.id, props.tab, props.sort, props.groupBy])}
          errorComponent={ResultsError}
          onCatch={(error) => console.error("Could not load Explore sets.", error)}
        >
          <Suspense
            fallback={
              <div className="search-results__loading">
                <LoadingIndicator label={copy.results.loading} />
              </div>
            }
          >
            <ResultsData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ResultsError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={backdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.results.error}
      headingLevel={1}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.results.retry}
        </Button>
      }
    />
  );
}

function ResultsData({ tab, sort, groupBy }: ExploreResultsProps) {
  const { supabase, account } = rootRouteApi.useRouteContext();
  const accountId = account?.id ?? null;
  const results = useSuspenseInfiniteQuery(
    exploreKeysetsOptions(supabase, accountId, tab, sort, groupBy),
  );
  const entries = useMemo(
    () => results.data.pages.flatMap((page) => page.entries),
    [results.data.pages],
  );
  const keysets = useMemo(
    () => [...new Map(entries.map(({ keyset }) => [keyset.id, keyset])).values()],
    [entries],
  );
  useFetchErrorSnackbar(
    results.isRefetchError,
    results.errorUpdatedAt,
    copy.results.refreshError,
    copy.results.retry,
    results.refetch,
  );

  if (!keysets.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>{copy.tabs.tab[tab].icon}</MdSymbol>}
        title={copy.panel[tab]}
        headingLevel={1}
      />
    );
  }
  const listProps = { keysets, entries, groupBy };
  return (
    <div className="explore-page__results">
      {accountId ? (
        <ResultItemsContext value={listProps}>
          <QueryErrorResetBoundary>
            {() => (
              <CatchBoundary
                getResetKey={() => JSON.stringify([accountId, keysets.map(({ id }) => id)])}
                onCatch={(error) => console.error("Could not load favourites.", error)}
                errorComponent={UnavailableFavourites}
              >
                <Suspense fallback={<ResultItems {...listProps} />}>
                  <FavouriteItems {...listProps} />
                </Suspense>
              </CatchBoundary>
            )}
          </QueryErrorResetBoundary>
        </ResultItemsContext>
      ) : (
        <ResultItems {...listProps} />
      )}
      <KeysetPagination {...results} />
    </div>
  );
}

interface ResultItemsProps {
  keysets: Array<Keyset>;
  entries: Array<KeysetGridEntry>;
  groupBy: KeysetGrouping;
  favourites?: Array<string>;
  favouriteKeysetIds?: Array<string>;
}

function ResultItems({
  keysets,
  entries,
  groupBy,
  favourites,
  favouriteKeysetIds,
}: ResultItemsProps) {
  const { account } = rootRouteApi.useRouteContext();
  const { view } = useView();
  const Results = view === "list" ? KeysetList : KeysetGrid;
  return (
    <Results
      keysets={keysets}
      orderedEntries={entries}
      groupBy={groupBy === "none" ? undefined : groupBy}
      suspendPalette={false}
      renderActions={
        account
          ? (keyset) => (
              <FavouriteAction
                keyset={keyset}
                accountId={account.id}
                selected={
                  favouriteKeysetIds?.includes(keyset.id)
                    ? favourites?.includes(keyset.id)
                    : undefined
                }
              />
            )
          : undefined
      }
    />
  );
}

function FavouriteItems(props: ResultItemsProps) {
  const { supabase, account } = rootRouteApi.useRouteContext();
  if (!account) throw new Error("An account is required to load favourites.");
  const ids = useMemo(() => props.keysets.map(({ id }) => id), [props.keysets]);
  const deferredIds = useDeferredValue(ids);
  const favourites = useSuspenseQuery(favouriteKeysetsOptions(supabase, account.id, deferredIds));
  useFetchErrorSnackbar(
    favourites.isRefetchError,
    favourites.errorUpdatedAt,
    searchCopy.favourites.loadError,
    searchCopy.favourites.retry,
    favourites.refetch,
  );
  return <ResultItems {...props} favourites={favourites.data} favouriteKeysetIds={deferredIds} />;
}

function UnavailableFavourites({ reset }: ErrorComponentProps) {
  const props = useContext(ResultItemsContext);
  if (!props) throw new Error("Explore results context is unavailable.");
  const queryReset = useQueryErrorResetBoundary();
  const retry = useCallback(async () => {
    queryReset.reset();
    reset();
  }, [queryReset, reset]);
  useFetchErrorSnackbar(
    true,
    0,
    searchCopy.favourites.loadError,
    searchCopy.favourites.retry,
    retry,
  );
  return <ResultItems {...props} />;
}
