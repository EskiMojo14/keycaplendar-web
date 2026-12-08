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
import { Suspense, useId } from "react";
import BEMHelper from "react-bem-helper";

import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { SearchEmptyState } from "#/routes/(keysets)/search/-components/empty-state";
import * as copy from "#/routes/(keysets)/search/-copy";
import {
  favouriteKeysetsAccountOptions,
  favouriteKeysetsOptions,
  keysetSearchAccountKey,
  keysetSearchOptions,
  searchResultLimit,
} from "#/routes/(keysets)/search/-queries";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import { showSnackbar } from "#/shared/lib/snackbar";
import type { createClient } from "#/shared/lib/supabase";
import {
  savedSetMembershipKey,
  savedSetMutationKey,
  savedSetMutationScope,
  savedSetsAccountKey,
  type SavedSetToggle,
} from "#/shared/lib/user-keyset-queries";
import {
  addUserKeyset,
  removeUserKeyset,
  type UserKeysetCategory,
} from "#/shared/lib/user-keysets";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";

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
        <KeysetGrid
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
    scope: savedSetMutationScope(accountId, keyset.id),
    mutationFn: async ({ selected: wasSelected }: SavedSetToggle) => {
      const data = { keysetId: keyset.id, category: "favorites" as const };
      if (wasSelected) await remove({ data });
      else await add({ data });
    },
    onMutate: async () => {
      await promiseAllKeyed({
        memberships: queryClient.cancelQueries({
          queryKey: savedSetMembershipKey(accountId, keyset.id),
        }),
        savedSets: queryClient.cancelQueries({ queryKey: savedSetsAccountKey(accountId) }),
        favourites: queryClient.cancelQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        search: queryClient.cancelQueries({ queryKey: keysetSearchAccountKey(accountId) }),
      });
    },
    onSuccess: (_result, { selected: wasSelected }) => {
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
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey, exact: true }) !== 1) return;
      await promiseAllKeyed({
        favourites: queryClient.invalidateQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        memberships: queryClient.invalidateQueries({
          queryKey: savedSetMembershipKey(accountId, keyset.id),
        }),
        savedSets: queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
        search: queryClient.invalidateQueries({ queryKey: keysetSearchAccountKey(accountId) }),
      });
    },
    onError: (error) => {
      console.error("Could not update favourite.", error);
      dispatch(showSnackbar({ message: copy.favourites.saveError, sound: "error" }));
    },
  });
  const name = `${keyset.profile} ${keyset.colorway}`;
  const displayedSelection = mutation.isPending ? !mutation.variables.selected : selected;
  return (
    <IconButton
      color="standard"
      aria-label={copy.favourites.label(name)}
      selected={displayedSelection}
      aria-disabled={selected === undefined || isMutating}
      icon={<MdSymbol fill={displayedSelection}>favorite</MdSymbol>}
      onClick={() => {
        if (selected !== undefined) mutation.mutate({ category: "favorites", selected });
      }}
    />
  );
}
