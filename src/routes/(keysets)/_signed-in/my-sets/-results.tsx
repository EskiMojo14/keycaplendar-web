import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense } from "react";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import { keysetGroup } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";

import type { Tab } from "./-constants";
import * as copy from "./-copy";
import { savedSetsOptions } from "./-queries";

const backdrop = materialShape("Puffy");

interface MySetsResultsProps {
  tab: Tab;
  accountId: string;
  supabase: ReturnType<typeof createClient>;
  sort: SortSelection<KeysetSortBy>;
  grouped: boolean;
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

function ResultsData({ tab, accountId, supabase, sort, grouped }: MySetsResultsProps) {
  const results = useSuspenseQuery(savedSetsOptions(supabase, accountId, tab, sort));
  const fields = {
    name: sortCopy.sort.name,
    gb_launch: sortCopy.sort.groupBuy,
    ic_date: sortCopy.sort.interestCheck,
  };
  const order =
    sort.sortBy === "name"
      ? sort.sortDir === "asc"
        ? sortCopy.sort.ascending
        : sortCopy.sort.descending
      : sort.sortDir === "asc"
        ? sortCopy.sort.oldest
        : sortCopy.sort.newest;

  const refreshError = results.isRefetchError && (
    <div role="alert">
      {copy.results.refreshError}{" "}
      <Button color="text" onClick={() => void results.refetch()}>
        {copy.results.retry}
      </Button>
    </div>
  );
  const refreshing = results.isRefetching && (
    <LoadingIndicator label={copy.results.loading} contained />
  );

  if (!results.data.length) {
    return (
      <>
        <EmptyState
          backdrop={backdrop}
          icon={<MdSymbol>{copy.tabs.tab[tab].icon}</MdSymbol>}
          title={copy.panel[tab].empty}
          headingLevel={1}
        />
        {refreshError}
        {refreshing}
      </>
    );
  }
  return (
    <div className="search-results">
      <section aria-label={copy.panel[tab].title}>
        <output className="search-results__announcement">
          {copy.results.summary(results.data.length, fields[sort.sortBy], order)}
        </output>
        {refreshError}
        {refreshing}
        <ResultsGrid
          key={JSON.stringify([accountId, tab])}
          keysets={results.data}
          sortBy={sort.sortBy}
          grouped={grouped}
        />
      </section>
    </div>
  );
}

interface ResultsGridProps {
  keysets: Array<Keyset>;
  sortBy: KeysetSortBy;
  grouped: boolean;
}

function ResultsGrid({ keysets, sortBy, grouped }: ResultsGridProps) {
  const { displayedKeysets, displayedGroupBy, gridRef } = useKeysetGridTransition(
    keysets,
    grouped ? sortBy : undefined,
  );
  return (
    <ol className="search-results__grid" ref={gridRef}>
      {displayedKeysets.flatMap((keyset, index) => {
        const group = displayedGroupBy ? keysetGroup(keyset, displayedGroupBy) : undefined;
        const previous = displayedKeysets[index - 1];
        const previousGroup =
          displayedGroupBy && previous ? keysetGroup(previous, displayedGroupBy) : undefined;
        const heading = group !== undefined && group !== previousGroup;
        return [
          ...(heading
            ? [
                <li
                  key={`heading-${keyset.id}`}
                  className="search-results__group-heading"
                  role="presentation"
                >
                  <h2>{group}</h2>
                </li>,
              ]
            : []),
          <li
            key={keyset.id}
            data-keyset=""
            style={{ "--keyset-transition-name": keysetTransitionName(keyset.id) }}
          >
            <KeysetCard
              keyset={keyset}
              headingLevel={displayedGroupBy ? 3 : 2}
              suspendPalette={false}
            />
          </li>,
        ];
      })}
    </ol>
  );
}
