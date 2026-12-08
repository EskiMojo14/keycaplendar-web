import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useIsMutating,
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, useEffect, useId } from "react";
import BEMHelper from "react-bem-helper";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import { keysetGroup } from "#/routes/(keysets)/-components/keyset-group";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import type { createClient } from "#/shared/lib/supabase";
import {
  savedSetMembershipKey,
  savedSetMutationKey,
  savedSetsAccountKey,
} from "#/shared/lib/user-keyset-queries";
import {
  addUserKeyset,
  removeUserKeyset,
  type UserKeysetCategory,
} from "#/shared/lib/user-keysets";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";
import { SearchEmptyState } from "./-empty-state";
import {
  favouriteKeysetsAccountOptions,
  favouriteKeysetsOptions,
  keysetSearchOptions,
  searchResultLimit,
} from "./-queries";
import type { SearchSortBy } from "./-sort-constants";

const bem = BEMHelper("search-results");
const errorBackdrop = materialShape("Bun");

function useFetchErrorSnackbar(
  failed: boolean,
  errorUpdatedAt: number,
  message: string,
  retryLabel: string,
  retry: () => Promise<unknown>,
) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!failed) return undefined;
    const id = dispatch(
      showSnackbar({
        message,
        sound: "error",
        action: { label: retryLabel, onClick: () => void retry() },
      }),
    );
    return () => {
      dispatch(snackbarDismissed(id));
    };
    // A failed retry needs another notification even while the query remains in error.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [dispatch, failed, errorUpdatedAt, message, retryLabel, retry]);
}

interface SearchResultsProps {
  query: string;
  supabase: ReturnType<typeof createClient>;
  accountId: string | null;
  sort: SortSelection<SearchSortBy>;
  grouped: boolean;
}

export function SearchResults({ query, supabase, accountId, sort, grouped }: SearchResultsProps) {
  const searchTerm = query.trim();
  if (!searchTerm) return <SearchEmptyState />;

  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify([searchTerm, sort.sortBy, sort.sortDir])}
          errorComponent={SearchResultsError}
          onCatch={(error) => console.error("Could not load search results.", error)}
        >
          <Suspense fallback={<ResultsLoading />}>
            <SearchResultsData
              query={searchTerm}
              supabase={supabase}
              accountId={accountId}
              sort={sort}
              grouped={grouped}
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

function SearchResultsData({ query, supabase, accountId, sort, grouped }: SearchResultsProps) {
  const results = useSuspenseQuery(keysetSearchOptions(supabase, query, searchResultLimit, sort));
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
                grouped={grouped}
              />
            </Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    );
  }
  return <ResultsGrid keysets={results.data} sort={sort} grouped={grouped} />;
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
  grouped: boolean;
}

function FavouriteResults({ supabase, accountId, keysets, sort, grouped }: FavouriteResultsProps) {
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
      grouped={grouped}
    />
  );
}

interface ResultsGridProps {
  keysets: Array<Keyset>;
  accountId?: string;
  favourites?: Array<string>;
  sort: SortSelection<SearchSortBy>;
  grouped: boolean;
}

function ResultsGrid({ keysets, accountId, favourites, sort, grouped }: ResultsGridProps) {
  const headingId = useId();
  const groupBy = grouped && sort.sortBy !== "relevance" ? sort.sortBy : undefined;
  const { displayedKeysets, displayedGroupBy, gridRef } = useKeysetGridTransition(keysets, groupBy);
  const summary = copy.results.summary(displayedKeysets.length);
  const sortFields = {
    name: copy.sort.name,
    gb_launch: copy.sort.groupBuy,
    ic_date: copy.sort.interestCheck,
  };
  const sortOrder =
    sort.sortBy === "name"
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
        <output {...bem("summary")}>
          <span>{summary}</span>
          <span {...bem("announcement")}>{sortDescription}</span>
        </output>
        <ol {...bem("grid")} ref={gridRef}>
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
                  actions={
                    accountId ? (
                      <FavouriteAction
                        keyset={keyset}
                        accountId={accountId}
                        selected={favourites?.includes(keyset.id)}
                      />
                    ) : undefined
                  }
                />
              </li>,
            ];
          })}
        </ol>
      </section>
    </div>
  );
}

interface FavouriteActionProps {
  keyset: Keyset;
  accountId: string;
  selected: boolean | undefined;
}

function FavouriteAction({ keyset, accountId, selected }: FavouriteActionProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const add = useServerFn(addUserKeyset);
  const remove = useServerFn(removeUserKeyset);
  const mutationKey = savedSetMutationKey(accountId, keyset.id);
  const isMutating = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (wasSelected: boolean) => {
      const data = { keysetId: keyset.id, category: "favorites" as const };
      if (wasSelected) await remove({ data });
      else await add({ data });
    },
    onMutate: async () => {
      await queryClient.cancelQueries({
        queryKey: savedSetMembershipKey(accountId, keyset.id),
      });
      await queryClient.cancelQueries({ queryKey: savedSetsAccountKey(accountId) });
    },
    onSuccess: async (_result, wasSelected) => {
      const accountOptions = favouriteKeysetsAccountOptions(accountId);
      const membershipKey = savedSetMembershipKey(accountId, keyset.id);
      queryClient.setQueryData<Array<UserKeysetCategory>>(membershipKey, (previous) => {
        if (!previous) return previous;
        if (wasSelected) return previous.filter((category) => category !== "favorites");
        return previous.includes("favorites") ? previous : [...previous, "favorites"];
      });
      queryClient.setQueriesData<Array<string>>(
        {
          queryKey: accountOptions.queryKey,
          predicate: ({ queryKey }) =>
            Array.isArray(queryKey[2]) && queryKey[2].includes(keyset.id),
        },
        (previous) => {
          if (!previous) return previous;
          if (wasSelected) return previous.filter((id) => id !== keyset.id);
          return previous.includes(keyset.id) ? previous : [...previous, keyset.id];
        },
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: accountOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: membershipKey }),
        queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
      ]);
    },
    onError: (error) => {
      console.error("Could not update favourite.", error);
      dispatch(showSnackbar({ message: copy.favourites.saveError, sound: "error" }));
    },
  });
  const name = `${keyset.profile} ${keyset.colorway}`;
  const displayedSelection = mutation.isPending ? !mutation.variables : selected;
  return (
    <IconButton
      color="standard"
      aria-label={copy.favourites.label(name)}
      selected={displayedSelection}
      aria-disabled={selected === undefined || isMutating}
      icon={<MdSymbol fill={displayedSelection}>favorite</MdSymbol>}
      onClick={() => {
        if (selected !== undefined) mutation.mutate(selected);
      }}
    />
  );
}
