import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, useCallback, useContext } from "react";

import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { KeysetGrid, type KeysetGridProps } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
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
          getResetKey={() => JSON.stringify([props.accountId, props.tab, props.sort])}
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
  const results = useSuspenseQuery(savedSetsOptions(supabase, accountId, tab, sort));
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
    gb_launch: sortCopy.sort.groupBuy,
    ic_date: sortCopy.sort.interestCheck,
  };
  const order =
    sort.sortBy === "name" || sort.sortBy === "designer"
      ? sort.sortDir === "asc"
        ? sortCopy.sort.ascending
        : sortCopy.sort.descending
      : sort.sortDir === "asc"
        ? sortCopy.sort.oldest
        : sortCopy.sort.newest;

  if (!results.data.length) {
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
    keysets: results.data,
    groupBy: groupBy === "none" ? undefined : groupBy,
    designerOrder: sort.sortBy === "designer" ? sort.sortDir : undefined,
    suspendPalette: false,
  };
  return (
    <div className="search-results">
      <section aria-label={copy.panel[tab].title}>
        <output className="search-results__announcement">
          {copy.results.summary(results.data.length, fields[sort.sortBy], order)}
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
          <KeysetGrid
            key={JSON.stringify([accountId, tab])}
            keysets={results.data}
            groupBy={groupBy === "none" ? undefined : groupBy}
            designerOrder={sort.sortBy === "designer" ? sort.sortDir : undefined}
            suspendPalette={false}
          />
        )}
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
  const keysetIds = props.keysets.map(({ id }) => id);
  const favourites = useSuspenseQuery(favouriteKeysetsOptions(supabase, accountId, keysetIds));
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
          selected={favourites.data.includes(keyset.id)}
        />
      )}
    />
  );
}
