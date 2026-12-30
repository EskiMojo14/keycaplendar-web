import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useMemo, type ReactNode } from "react";

import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const backdrop = materialShape("Puffy");

interface KeysetResultsProps {
  options: ReturnType<typeof keysetResultsOptions>;
  /** Names the results for assistive technology. */
  label: string;
  /** Shown when there are no results. */
  empty: ReactNode;
}

/** Loads and shows the pages of a results query, as cards or a list. */
export function KeysetResults(props: KeysetResultsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify(props.options.queryKey)}
          errorComponent={ResultsError}
          onCatch={(error) => console.error("Could not load keyset results.", error)}
        >
          <Suspense
            fallback={
              <div className="search-results__loading">
                <LoadingIndicator label={copy.loading} />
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
      title={copy.error}
      headingLevel={1}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.retry}
        </Button>
      }
    />
  );
}

function ResultsData({ options, label, empty }: KeysetResultsProps) {
  const { view } = useView();
  const [, accountId, { sort, groupBy, ...source }] = options.queryKey;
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
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: results.refetch,
  });
  const fields = {
    relevance: sortCopy.sort.bestMatch,
    name: sortCopy.sort.name,
    designer: sortCopy.sort.designer,
    vendor: sortCopy.sort.vendor,
    gb_launch: sortCopy.sort.groupBuy,
    gb_end: sortCopy.sort.groupBuyEnd,
    ic_date: sortCopy.sort.interestCheck,
    created_at: sortCopy.sort.added,
    updated_at: sortCopy.sort.updated,
  };
  const order =
    sort.sortBy === "name" || sort.sortBy === "designer" || sort.sortBy === "vendor"
      ? sort.sortDir === "asc"
        ? sortCopy.sort.ascending
        : sortCopy.sort.descending
      : sort.sortDir === "asc"
        ? sortCopy.sort.oldest
        : sortCopy.sort.newest;

  if (!entries.length) return empty;
  // A different source remounts the results, but a new order lets them move.
  const listKey = JSON.stringify([accountId, source]);
  const listProps = {
    keysets,
    orderedEntries: entries,
    resultsKey: options.queryKey,
    groupBy: groupBy === "none" ? undefined : groupBy,
    suspendPalette: false,
  };
  return (
    <div className="search-results">
      <section aria-label={label}>
        <output className="search-results__announcement">
          {copy.summary(keysets.length, fields[sort.sortBy], order)}
        </output>
        {view === "list" ? (
          <KeysetList key={listKey} {...listProps} />
        ) : (
          <KeysetGrid key={listKey} {...listProps} />
        )}
        <KeysetPagination {...results} />
      </section>
    </div>
  );
}
