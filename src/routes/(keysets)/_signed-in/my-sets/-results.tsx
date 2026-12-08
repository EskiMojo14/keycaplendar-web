import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useId } from "react";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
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

function ResultsData({ tab, accountId, supabase, sort }: MySetsResultsProps) {
  const headingId = useId();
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
      <section aria-labelledby={headingId}>
        <h1 id={headingId} className="search-results__heading">
          {copy.panel[tab].title}
        </h1>
        <output className="search-results__summary">
          {copy.results.summary(results.data.length, fields[sort.sortBy], order)}
        </output>
        {refreshError}
        {refreshing}
        <ol className="search-results__grid">
          {results.data.map((keyset) => (
            <li key={keyset.id}>
              <KeysetCard keyset={keyset} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
