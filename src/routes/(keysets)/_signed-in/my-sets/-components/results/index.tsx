import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, useCallback, useContext, useDeferredValue, useMemo } from "react";

import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { KeysetGrid, type KeysetGridProps } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { Tab } from "#/routes/(keysets)/_signed-in/my-sets/-constants";
import * as copy from "#/routes/(keysets)/_signed-in/my-sets/-copy";
import { savedSetsOptions } from "#/routes/(keysets)/_signed-in/my-sets/-queries";
import * as searchCopy from "#/routes/(keysets)/search/-copy";
import { favouriteKeysetsOptions } from "#/routes/(keysets)/search/-queries";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { createClient } from "#/shared/lib/supabase";

const backdrop = materialShape("Puffy");
type FavouriteListProps = KeysetGridProps & Pick<MySetsResultsProps, "accountId">;
const FavouriteListContext = createContext<FavouriteListProps | null>(null);

interface MySetsResultsProps {
  tab: Tab;
  accountId: string;
  supabase: ReturnType<typeof createClient>;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
}

export function MySetsResults(props: MySetsResultsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() =>
            JSON.stringify([props.accountId, props.tab, props.sort, props.groupBy])
          }
          errorComponent={ResultsError}
          onCatch={(error) => console.error("Could not load saved sets.", error)}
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

function ResultsData({ tab, accountId, supabase, sort, groupBy }: MySetsResultsProps) {
  const { view } = useView();
  const results = useSuspenseInfiniteQuery(
    savedSetsOptions(supabase, accountId, tab, sort, groupBy),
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
  const fields = {
    name: sortCopy.sort.name,
    designer: sortCopy.sort.designer,
    vendor: sortCopy.sort.vendor,
    gb_launch: sortCopy.sort.groupBuy,
    ic_date: sortCopy.sort.interestCheck,
  };
  const order =
    sort.sortBy === "name" || sort.sortBy === "designer" || sort.sortBy === "vendor"
      ? sort.sortDir === "asc"
        ? sortCopy.sort.ascending
        : sortCopy.sort.descending
      : sort.sortDir === "asc"
        ? sortCopy.sort.oldest
        : sortCopy.sort.newest;

  if (!entries.length) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>{copy.tabs.tab[tab].icon}</MdSymbol>}
        title={copy.panel[tab].empty}
        headingLevel={1}
      />
    );
  }
  const listProps = {
    keysets,
    orderedEntries: entries,
    groupBy: groupBy === "none" ? undefined : groupBy,
    suspendPalette: false,
  };
  return (
    <div className="search-results">
      <section aria-label={copy.panel[tab].title}>
        <output className="search-results__announcement">
          {copy.results.summary(keysets.length, fields[sort.sortBy], order)}
        </output>
        {view === "list" ? (
          <FavouriteListContext value={{ ...listProps, accountId }}>
            <QueryErrorResetBoundary>
              {() => (
                <CatchBoundary
                  getResetKey={() =>
                    JSON.stringify([accountId, tab, listProps.keysets.map(({ id }) => id)])
                  }
                  onCatch={(error) => console.error("Could not load favourites.", error)}
                  errorComponent={UnavailableFavouriteList}
                >
                  <Suspense
                    fallback={<PendingFavouriteList accountId={accountId} {...listProps} />}
                  >
                    <FavouriteList
                      key={JSON.stringify([accountId, tab])}
                      accountId={accountId}
                      supabase={supabase}
                      {...listProps}
                    />
                  </Suspense>
                </CatchBoundary>
              )}
            </QueryErrorResetBoundary>
          </FavouriteListContext>
        ) : (
          <KeysetGrid key={JSON.stringify([accountId, tab])} {...listProps} />
        )}
        <KeysetPagination {...results} />
      </section>
    </div>
  );
}

function PendingFavouriteList({ accountId, ...props }: FavouriteListProps) {
  return (
    <KeysetList
      {...props}
      renderActions={(keyset) => (
        <FavouriteAction keyset={keyset} accountId={accountId} selected={undefined} />
      )}
    />
  );
}

function UnavailableFavouriteList({ reset }: ErrorComponentProps) {
  const props = useContext(FavouriteListContext);
  if (!props) throw new Error("Favourite list context is unavailable.");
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
  return <PendingFavouriteList {...props} />;
}

function FavouriteList({
  accountId,
  supabase,
  ...props
}: KeysetGridProps & Pick<MySetsResultsProps, "accountId" | "supabase">) {
  const keysetIds = useMemo(() => props.keysets.map(({ id }) => id), [props.keysets]);
  const deferredIds = useDeferredValue(keysetIds);
  const favourites = useSuspenseQuery(favouriteKeysetsOptions(supabase, accountId, deferredIds));
  useFetchErrorSnackbar(
    favourites.isRefetchError,
    favourites.errorUpdatedAt,
    searchCopy.favourites.loadError,
    searchCopy.favourites.retry,
    favourites.refetch,
  );
  return (
    <KeysetList
      {...props}
      renderActions={(keyset) => (
        <FavouriteAction
          keyset={keyset}
          accountId={accountId}
          selected={
            deferredIds.includes(keyset.id) ? favourites.data.includes(keyset.id) : undefined
          }
        />
      )}
    />
  );
}
