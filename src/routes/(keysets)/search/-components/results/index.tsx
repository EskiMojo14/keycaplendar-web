import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useDeferredValue, useId, useMemo } from "react";
import BEMHelper from "react-bem-helper";

import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGridEntry, KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { SearchEmptyState } from "#/routes/(keysets)/search/-components/empty-state";
import * as copy from "#/routes/(keysets)/search/-copy";
import { favouriteKeysetsOptions, keysetSearchOptions } from "#/routes/(keysets)/search/-queries";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";

const bem = BEMHelper("search-results");
const errorBackdrop = materialShape("Bun");

interface SearchResultsProps {
  query: string;
  supabase: ReturnType<typeof createClient>;
  accountId: string | null;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

export function SearchResults({ query, supabase, accountId, sort, groupBy }: SearchResultsProps) {
  const searchTerm = query.trim();
  if (!searchTerm) return <SearchEmptyState />;

  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() =>
            JSON.stringify([accountId, searchTerm, sort.sortBy, sort.sortDir, groupBy])
          }
          errorComponent={SearchResultsError}
          onCatch={(error) => console.error("Could not load search results.", error)}
        >
          <Suspense fallback={<ResultsLoading />}>
            <SearchResultsData
              query={searchTerm}
              supabase={supabase}
              accountId={accountId}
              sort={sort}
              groupBy={groupBy}
            />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ResultsLoading() {
  return (
    <div {...bem("loading")}>
      <LoadingIndicator label={copy.results.loading} />
    </div>
  );
}

function SearchResultsError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.results.errorTitle}
      supporting={<span role="alert">{copy.results.errorDescription}</span>}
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
      headingLevel={1}
    />
  );
}

function SearchResultsData({ query, supabase, accountId, sort, groupBy }: SearchResultsProps) {
  const results = useSuspenseInfiniteQuery(
    keysetSearchOptions(supabase, accountId, query, sort, groupBy),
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
  if (!entries.length) return <SearchEmptyState query={query} />;
  const pagination = <KeysetPagination {...results} />;
  if (accountId) {
    const keysetIds = keysets.map(({ id }) => id);
    const resetKey = JSON.stringify([accountId, keysetIds]);
    return (
      <>
        <QueryErrorResetBoundary>
          {() => (
            <CatchBoundary
              getResetKey={() => resetKey}
              errorComponent={FavouritesError}
              onCatch={(error) => console.error("Could not load favourites.", error)}
            >
              <Suspense fallback={<ResultsLoading />}>
                <FavouriteResults
                  key={accountId}
                  supabase={supabase}
                  accountId={accountId}
                  keysets={keysets}
                  entries={entries}
                  sort={sort}
                  groupBy={groupBy}
                />
              </Suspense>
            </CatchBoundary>
          )}
        </QueryErrorResetBoundary>
        {pagination}
      </>
    );
  }
  return (
    <>
      <ResultsGrid keysets={keysets} entries={entries} sort={sort} groupBy={groupBy} />
      {pagination}
    </>
  );
}

function FavouritesError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.favourites.loadError}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.favourites.retry}
        </Button>
      }
      headingLevel={1}
    />
  );
}

interface FavouriteResultsProps {
  supabase: ReturnType<typeof createClient>;
  accountId: string;
  keysets: Array<Keyset>;
  entries: Array<KeysetGridEntry>;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

function FavouriteResults({
  supabase,
  accountId,
  keysets,
  entries,
  sort,
  groupBy,
}: FavouriteResultsProps) {
  const keysetIds = useMemo(() => keysets.map(({ id }) => id), [keysets]);
  const deferredIds = useDeferredValue(keysetIds);
  const favourites = useSuspenseQuery(favouriteKeysetsOptions(supabase, accountId, deferredIds));
  useFetchErrorSnackbar(
    favourites.isRefetchError,
    favourites.errorUpdatedAt,
    copy.favourites.loadError,
    copy.favourites.retry,
    favourites.refetch,
  );
  return (
    <ResultsGrid
      keysets={keysets}
      entries={entries}
      accountId={accountId}
      favourites={favourites.data}
      favouriteKeysetIds={deferredIds}
      sort={sort}
      groupBy={groupBy}
    />
  );
}

interface ResultsGridProps {
  keysets: Array<Keyset>;
  entries: Array<KeysetGridEntry>;
  accountId?: string;
  favourites?: Array<string>;
  favouriteKeysetIds?: Array<string>;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

function ResultsGrid({
  keysets,
  entries,
  accountId,
  favourites,
  favouriteKeysetIds,
  sort,
  groupBy,
}: ResultsGridProps) {
  const { view } = useView();
  const Results = view === "list" ? KeysetList : KeysetGrid;
  const headingId = useId();
  const resolvedGroupBy = groupBy === "none" ? undefined : groupBy;
  const sortFields = {
    name: copy.sort.name,
    designer: copy.sort.designer,
    vendor: copy.sort.vendor,
    gb_launch: copy.sort.groupBuy,
    ic_date: copy.sort.interestCheck,
  };
  const sortOrder =
    sort.sortBy === "name" || sort.sortBy === "designer" || sort.sortBy === "vendor"
      ? sort.sortDir === "asc"
        ? copy.sort.ascending
        : copy.sort.descending
      : sort.sortDir === "asc"
        ? copy.sort.oldest
        : copy.sort.newest;
  const sortDescription =
    sort.sortBy === "relevance" ? "" : copy.results.sorted("", sortFields[sort.sortBy], sortOrder);

  return (
    <div {...bem()}>
      <section aria-labelledby={headingId}>
        <h1 id={headingId} {...bem("heading")}>
          {copy.results.title}
        </h1>
        <Results
          keysets={keysets}
          orderedEntries={entries}
          suspendPalette={false}
          groupBy={resolvedGroupBy}
          renderSummary={(displayedCount) => (
            <output {...bem("summary")}>
              <span>{copy.results.summary(displayedCount)}</span>
              <span {...bem("announcement")}>{sortDescription}</span>
            </output>
          )}
          renderActions={
            accountId
              ? (keyset) => (
                  <FavouriteAction
                    keyset={keyset}
                    accountId={accountId}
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
      </section>
    </div>
  );
}
