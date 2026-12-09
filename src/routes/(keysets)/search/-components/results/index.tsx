import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useId } from "react";
import BEMHelper from "react-bem-helper";

import { FavouriteAction } from "#/routes/(keysets)/-components/favourite-action";
import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { SearchEmptyState } from "#/routes/(keysets)/search/-components/empty-state";
import * as copy from "#/routes/(keysets)/search/-copy";
import {
  favouriteKeysetsOptions,
  keysetSearchOptions,
  searchResultLimit,
} from "#/routes/(keysets)/search/-queries";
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
          getResetKey={() => JSON.stringify([accountId, searchTerm, sort.sortBy, sort.sortDir])}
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
  const results = useSuspenseQuery(
    keysetSearchOptions(supabase, accountId, query, searchResultLimit, sort),
  );
  useFetchErrorSnackbar(
    results.isRefetchError,
    results.errorUpdatedAt,
    copy.results.refreshError,
    copy.results.retry,
    results.refetch,
  );
  if (!results.data.length) return <SearchEmptyState query={query} />;
  if (accountId) {
    const keysetIds = results.data.map(({ id }) => id);
    const resetKey = JSON.stringify([accountId, keysetIds]);
    return (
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
                keysets={results.data}
                sort={sort}
                groupBy={groupBy}
              />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    );
  }
  return <ResultsGrid keysets={results.data} sort={sort} groupBy={groupBy} />;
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
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

function FavouriteResults({ supabase, accountId, keysets, sort, groupBy }: FavouriteResultsProps) {
  const keysetIds = keysets.map(({ id }) => id);
  const favourites = useSuspenseQuery(favouriteKeysetsOptions(supabase, accountId, keysetIds));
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
      accountId={accountId}
      favourites={favourites.data}
      sort={sort}
      groupBy={groupBy}
    />
  );
}

interface ResultsGridProps {
  keysets: Array<Keyset>;
  accountId?: string;
  favourites?: Array<string>;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

function ResultsGrid({ keysets, accountId, favourites, sort, groupBy }: ResultsGridProps) {
  const { view } = useView();
  const Results = view === "list" ? KeysetList : KeysetGrid;
  const headingId = useId();
  const resolvedGroupBy = groupBy === "none" ? undefined : groupBy;
  const sortFields = {
    name: copy.sort.name,
    designer: copy.sort.designer,
    gb_launch: copy.sort.groupBuy,
    ic_date: copy.sort.interestCheck,
  };
  const sortOrder =
    sort.sortBy === "name" || sort.sortBy === "designer"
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
          groupBy={resolvedGroupBy}
          designerOrder={sort.sortBy === "designer" ? sort.sortDir : undefined}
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
                    selected={favourites?.includes(keyset.id)}
                  />
                )
              : undefined
          }
        />
      </section>
    </div>
  );
}
