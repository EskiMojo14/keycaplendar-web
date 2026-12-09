import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useMemo } from "react";

import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { useFavourites } from "#/routes/(keysets)/-components/favourite-action/use-favourites";
import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { Tab } from "#/routes/(keysets)/_signed-in/my-sets/-constants";
import * as copy from "#/routes/(keysets)/_signed-in/my-sets/-copy";
import { savedSetsOptions } from "#/routes/(keysets)/_signed-in/my-sets/-queries";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { createClient } from "#/shared/lib/supabase";

const backdrop = materialShape("Puffy");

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
  const favourites = useFavourites(
    supabase,
    view === "list" ? accountId : null,
    results.data.pages,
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
          <KeysetList
            key={JSON.stringify([accountId, tab])}
            {...listProps}
            renderActions={(keyset) => (
              <FavouriteAction
                keyset={keyset}
                accountId={accountId}
                selected={favourites.get(keyset.id)}
              />
            )}
          />
        ) : (
          <KeysetGrid key={JSON.stringify([accountId, tab])} {...listProps} />
        )}
        <KeysetPagination {...results} />
      </section>
    </div>
  );
}
