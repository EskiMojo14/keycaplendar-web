import { materialShape } from "@kyralabs/m3e-shapes";
import type { PayloadAction } from "@reduxjs/toolkit";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useId, useMemo, useState } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGridEntry, KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";
import { SearchEmptyState } from "#/routes/(keysets)/search/-components/empty-state";
import { RecentKeysets } from "#/routes/(keysets)/search/-components/recent-keysets";
import * as copy from "#/routes/(keysets)/search/-copy";
import { keysetSearchOptions } from "#/routes/(keysets)/search/-queries";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { TextPulse } from "#/shared/components/text-pulse";
import type { Keyset } from "#/shared/lib/keysets";
import type { AppSupabaseClient } from "#types/supabase";

const bem = BEMHelper("search-results");
const errorBackdrop = materialShape("Bun");

interface SearchResultsProps {
  query: string;
  supabase: AppSupabaseClient;
  accountId: string | null;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

export function SearchResults({ query, supabase, accountId, sort, groupBy }: SearchResultsProps) {
  const searchTerm = query.trim();
  const [hasSearched, setHasSearched] = useState(!!searchTerm);
  if (searchTerm && !hasSearched) setHasSearched(true);
  if (!searchTerm) {
    return (
      <RecentKeysets supabase={supabase} accountId={accountId} emphasizeTitle={!hasSearched} />
    );
  }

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
  const options = keysetSearchOptions({ supabase, accountId, searchTerm: query, sort, groupBy });
  const results = useSuspenseInfiniteQuery(options);
  const entries = useMemo(
    () => results.data.pages.flatMap((page) => page.entries),
    [results.data.pages],
  );
  const keysets = useMemo(
    () => [...new Map(entries.map(({ keyset }) => [keyset.id, keyset])).values()],
    [entries],
  );
  useFetchErrorSnackbar({
    failed: results.isRefetchError,
    errorUpdatedAt: results.errorUpdatedAt,
    message: copy.results.refreshError,
    retryLabel: copy.results.retry,
    retry: results.refetch,
  });
  if (!entries.length) return <SearchEmptyState query={query} />;
  return (
    <>
      <ResultsGrid
        query={query}
        keysets={keysets}
        entries={entries}
        resultsKey={options.queryKey}
        sort={sort}
        groupBy={groupBy}
      />
      <KeysetPagination {...results} />
    </>
  );
}

interface ResultsGridProps {
  query: string;
  keysets: Array<Keyset>;
  entries: Array<KeysetGridEntry>;
  resultsKey: KeysetResultsKey;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
}

function ResultsGrid({ query, keysets, entries, resultsKey, sort, groupBy }: ResultsGridProps) {
  const { view } = useView();
  const Results = view === "list" ? KeysetList : KeysetGrid;
  const headingId = useId();
  const resolvedGroupBy = groupBy === "none" ? undefined : groupBy;
  const sortFields = {
    name: copy.sort.name,
    designer: copy.sort.designer,
    vendor: copy.sort.vendor,
    gb_launch: copy.sort.groupBuy,
    gb_end: copy.sort.groupBuyEnd,
    ic_date: copy.sort.interestCheck,
    created_at: copy.sort.added,
    updated_at: copy.sort.updated,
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
          resultsKey={resultsKey}
          suspendPalette={false}
          groupBy={resolvedGroupBy}
          renderSummary={(displayedCount) => (
            <output {...bem("summary")}>
              <SearchSummary key={query} count={displayedCount} expectedCount={keysets.length} />
              <span {...bem("announcement")}>{sortDescription}</span>
            </output>
          )}
        />
      </section>
    </div>
  );
}

interface SearchSummaryProps {
  count: number;
  expectedCount: number;
}

interface SearchSummaryState {
  initialCount: number;
  displayedCount: number;
  phase: "waiting" | "pulsing" | "settled";
}

function SearchSummary({ count, expectedCount }: SearchSummaryProps) {
  const summary = copy.results.summary(count);
  const initialState: SearchSummaryState = {
    initialCount: expectedCount,
    displayedCount: count,
    phase: count === expectedCount ? "pulsing" : "waiting",
  };
  const [emphasis, emphasisActions] = useLocalSlice({
    initialState,
    reducers: {
      displayedCountChanged(state, action: PayloadAction<number>) {
        state.displayedCount = action.payload;
        // The grid can retain the previous query's entries during its view transition.
        if (state.phase === "waiting" && state.displayedCount === state.initialCount) {
          state.phase = "pulsing";
        } else if (state.phase === "pulsing" && state.displayedCount !== state.initialCount) {
          state.phase = "settled";
        }
      },
    },
  });
  if (count !== emphasis.displayedCount) emphasisActions.displayedCountChanged(count);

  return emphasis.phase === "pulsing" ? (
    <TextPulse token="body-medium" once>
      {summary}
    </TextPulse>
  ) : (
    <span>{summary}</span>
  );
}
