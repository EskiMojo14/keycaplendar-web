import { useDebouncer } from "@tanstack/react-pacer";
import { useIsFetching } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingSchema,
  migrateKeysetGrouping,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { Pane } from "#/shared/components/pane/pane";
import { SearchSuggestions } from "#/shared/components/search/search-suggestions";
import { MdSymbol } from "#/shared/components/symbol";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { keysetPalette } from "#/shared/lib/keysets";
import { pageMetadata } from "#/shared/lib/metadata";
import { preloadQuery } from "#/shared/lib/query";
import { normalizeSearchText } from "#/shared/lib/search-text";
import { showSnackbar } from "#/shared/lib/snackbar";
import { sortParamsEntries } from "#/shared/lib/sort";
import { useAppDispatch } from "#/shared/store/hooks";

import { SearchResults } from "./-components/results";
import { SearchSort } from "./-components/sort";
import * as copy from "./-copy";
import { keysetSearchOptions, recentKeysetsOptions } from "./-queries";
import { searchSortBySchema } from "./-sort-constants";

import resultsStyles from "#/routes/(keysets)/-components/keyset-results/index.css?url";
import recentStyles from "#/routes/(keysets)/search/-components/recent-keysets/index.css?url";

const historyKey = "keycaplendar.search-history";
const historyLimit = 8;
const minimumSearchProgressDuration = 500;
const searchSchema = v.looseObject({
  query: v.optional(
    v.fallback(
      v.pipe(
        v.nullish(v.union([v.string(), v.number(), v.boolean()])),
        v.transform((value) => (value === undefined ? undefined : String(value))),
      ),
      undefined,
    ),
  ),
  ...sortParamsEntries(v.optional(v.fallback(searchSortBySchema, "relevance"), "relevance")),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
});
const historySchema = v.array(v.string());

function readHistory() {
  const stored = window.localStorage.getItem(historyKey);
  if (stored === null) return [];
  const history = v.parse(historySchema, JSON.parse(stored));
  if (history.length <= historyLimit) return history;
  const trimmed = history.slice(0, historyLimit);
  window.localStorage.setItem(historyKey, JSON.stringify(trimmed));
  return trimmed;
}

export const Route = createFileRoute("/(keysets)/search/")({
  validateSearch: v.pipe(v.looseObject({}), v.transform(migrateKeysetGrouping), searchSchema),
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  loaderDeps: ({ search }) => ({
    query: search.query?.trim() ?? "",
    sortBy: search.sortBy,
    sortDir: search.sortDir,
    groupBy: search.groupBy ?? defaultKeysetGrouping(search.sortBy),
  }),
  loader: async ({
    context: { queryClient, supabase, account },
    deps: { query, sortBy, sortDir, groupBy },
    cause,
  }) => {
    if (!query) {
      const recentOptions = recentKeysetsOptions(supabase, account?.id ?? null);
      // In the browser, the page shows its loading indicator instead of holding up navigation.
      if (typeof window !== "undefined") preloadQuery(queryClient, recentOptions);
      const recent =
        typeof window !== "undefined"
          ? queryClient.getQueryData(recentOptions.queryKey)
          : await queryClient
              .query({ ...recentOptions, staleTime: "static" })
              .catch((error: unknown) => {
                console.error("Could not preload recent keysets.", error);
                // The browser retries, so later visitors must not share this render.
                preventSharedCaching();
                return undefined;
              });
      const recentPalettes = new Set(
        [...(recent?.added ?? []), ...(recent?.updated ?? [])].flatMap(
          (keyset) => keysetPalette(keyset)?.href ?? [],
        ),
      );
      return { palettes: [...recentPalettes] };
    }
    const options = keysetSearchOptions({
      supabase,
      accountId: account?.id ?? null,
      searchTerm: query,
      sort: { sortBy, sortDir },
      groupBy,
    });
    // Let deferred rendering own subsequent reads; waiting here replaces the page with router pending UI.
    const keysets =
      typeof window !== "undefined" && cause === "stay"
        ? queryClient.getQueryData(options.queryKey)
        : await queryClient
            .infiniteQuery({ ...options, staleTime: "static" })
            .catch((error: unknown) => {
              console.error("Could not preload search results.", error);
              // The results boundary retries in the browser, so later visitors must not share this render.
              preventSharedCaching();
              return undefined;
            });
    const palettes = new Set(
      keysets?.pages.flatMap((page) =>
        page.entries.flatMap(({ keyset }) => {
          const palette = keysetPalette(keyset);
          return palette ? [palette.href] : [];
        }),
      ),
    );
    return { palettes: [...palettes] };
  },
  head: ({ loaderData }) => {
    const metadata = pageMetadata({ ...copy.metadata, canonicalPath: "/search" });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: resultsStyles },
        { rel: "stylesheet", href: recentStyles },
        ...(loaderData?.palettes.map((palette) => ({
          rel: "stylesheet",
          href: palette,
          precedence: "palette",
        })) ?? []),
      ],
    };
  },
  staticData: {
    pane: true,
    contentWidth: "wide",
    appBar: {
      search: <SearchAppBar />,
      actions: <SearchSortAction />,
      updatesLink: true,
    },
  },
  component: SearchPage,
});

// oxlint-disable-next-line react/only-export-components
function SearchPage() {
  const { query, sortBy, sortDir, groupBy = defaultKeysetGrouping(sortBy) } = Route.useSearch();
  const { supabase, account } = Route.useRouteContext();
  // The first non-empty search needs its own loading boundary.
  return (
    <Pane className="search-page">
      <DeferredSearchResults
        key={query?.trim() ? "search" : "empty"}
        query={query ?? ""}
        sortBy={sortBy}
        sortDir={sortDir}
        groupBy={groupBy}
        supabase={supabase}
        accountId={account?.id ?? null}
      />
    </Pane>
  );
}

interface DeferredSearchResultsProps {
  query: string;
  sortBy: ReturnType<typeof Route.useSearch>["sortBy"];
  sortDir: ReturnType<typeof Route.useSearch>["sortDir"];
  groupBy: KeysetGrouping;
  supabase: ReturnType<typeof Route.useRouteContext>["supabase"];
  accountId: string | null;
}

// oxlint-disable-next-line react/only-export-components
function DeferredSearchResults({
  query,
  sortBy,
  sortDir,
  groupBy,
  supabase,
  accountId,
}: DeferredSearchResultsProps) {
  const search = useMemo(
    () => ({ query, sortBy, sortDir, groupBy }),
    [query, sortBy, sortDir, groupBy],
  );
  const deferredSearch = useDeferredValue(search);
  return (
    <SearchResults
      query={deferredSearch.query}
      supabase={supabase}
      accountId={accountId}
      sort={{ sortBy: deferredSearch.sortBy, sortDir: deferredSearch.sortDir }}
      groupBy={deferredSearch.groupBy}
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function SearchSortAction() {
  const { sortBy, sortDir, groupBy = defaultKeysetGrouping(sortBy) } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();
  const [selection, setOptimisticSelection] = useOptimistic({ sortBy, sortDir, groupBy });

  return (
    <SearchSort
      {...selection}
      onGroupByChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, groupBy: next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update grouping.", error));
      }}
      onChange={(nextSelection) =>
        startTransition(async () => {
          setOptimisticSelection({
            ...nextSelection,
            groupBy:
              sortBy === nextSelection.sortBy
                ? groupBy
                : defaultKeysetGrouping(nextSelection.sortBy),
          });
          try {
            await navigate({
              search: (previous) => ({
                ...previous,
                ...nextSelection,
                groupBy: previous.sortBy === nextSelection.sortBy ? previous.groupBy : undefined,
              }),
              replace: true,
              resetScroll: false,
              viewTransition: false,
            });
          } catch (error) {
            console.error("Could not update the sort order.", error);
          }
        })
      }
    />
  );
}

function useSearchProgress(fetching: boolean) {
  const [visible, setVisible] = useState(fetching);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (fetching) {
      startedAt.current ??= performance.now();
      // oxlint-disable-next-line react/set-state-in-effect
      setVisible(true);
      return undefined;
    }

    if (startedAt.current === null) return undefined;
    const remaining = Math.max(
      0,
      minimumSearchProgressDuration - (performance.now() - startedAt.current),
    );
    const timer = window.setTimeout(() => {
      startedAt.current = null;
      setVisible(false);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [fetching]);

  return fetching || visible;
}

// oxlint-disable-next-line react/only-export-components
function SearchAppBar() {
  const {
    query = "",
    sortBy,
    sortDir,
    groupBy = defaultKeysetGrouping(sortBy),
  } = Route.useSearch();
  const { supabase, account } = Route.useRouteContext();
  const options = keysetSearchOptions({
    supabase,
    accountId: account?.id ?? null,
    searchTerm: query.trim(),
    sort: {
      sortBy,
      sortDir,
    },
    groupBy,
  });
  const fetchingResults = useIsFetching({ queryKey: options.queryKey, exact: true });
  const searching = useSearchProgress(!!query.trim() && fetchingResults > 0);
  const navigate = Route.useNavigate();
  const dispatch = useAppDispatch();
  const [history, setHistory] = useState<Array<string>>([]);
  const [draft, setDraft] = useState(query);
  const lastWrittenQuery = useRef<string | undefined>(undefined);
  const composing = useRef(false);
  const historySuggestions = history.map((value) => ({
    value,
    icon: <MdSymbol>history</MdSymbol>,
  }));

  const reportStorageError = useCallback(
    (error: unknown) => {
      console.error("Could not access search history.", error);
      dispatch(showSnackbar({ message: copy.historyError, sound: "error" }));
    },
    [dispatch],
  );

  function updateHistory(update: (previous: Array<string>) => Array<string>) {
    try {
      const next = update(readHistory());
      window.localStorage.setItem(historyKey, JSON.stringify(next));
      setHistory(next);
    } catch (error) {
      reportStorageError(error);
    }
  }

  function saveQuery(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    const normalized = normalizeSearchText(trimmed);
    updateHistory((previous) =>
      [trimmed, ...previous.filter((item) => normalizeSearchText(item) !== normalized)].slice(
        0,
        historyLimit,
      ),
    );
  }

  const save = useDebouncer(saveQuery, { wait: 2000 });
  const updateQuery = useDebouncer(
    (value: string) => {
      lastWrittenQuery.current = value;
      void navigate({
        search: (previous) => ({ ...previous, query: value || undefined }),
        replace: true,
        resetScroll: false,
        viewTransition: false,
      }).catch((error: unknown) => {
        if (lastWrittenQuery.current === value) lastWrittenQuery.current = undefined;
        console.error("Could not update the search query.", error);
      });
    },
    { wait: 300 },
  );

  useEffect(() => {
    try {
      // Storage is browser-only; read it after hydration to keep SSR output consistent.
      // oxlint-disable-next-line react/set-state-in-effect
      setHistory(readHistory());
    } catch (error) {
      reportStorageError(error);
    }
    function handleStorage(event: StorageEvent) {
      if (event.key !== historyKey && event.key !== null) return;
      try {
        setHistory(readHistory());
      } catch (error) {
        reportStorageError(error);
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [reportStorageError]);

  useEffect(() => {
    if (query === lastWrittenQuery.current) {
      lastWrittenQuery.current = undefined;
      return;
    }
    save.cancel();
    updateQuery.cancel();
    setDraft(query);
  }, [query, save, updateQuery]);

  function changeQuery(value: string) {
    setDraft(value);
    updateQuery.maybeExecute(value);
    if (composing.current || !value.trim()) save.cancel();
    else save.maybeExecute(value);
  }

  return (
    <SearchSuggestions
      label={copy.searchLabel}
      loading={searching}
      data-route-focus=""
      name="query"
      value={draft}
      suggestions={historySuggestions}
      suggestionsLabel={copy.recentSearches}
      onChange={(event) => changeQuery(event.currentTarget.value)}
      onCompositionStart={() => {
        composing.current = true;
        save.cancel();
      }}
      onCompositionEnd={(event) => {
        composing.current = false;
        if (event.currentTarget.value.trim()) save.maybeExecute(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        // Safari may dispatch the confirming key after compositionend with keyCode 229.
        // oxlint-disable-next-line typescript/no-deprecated
        if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        save.cancel();
        saveQuery(event.currentTarget.value);
      }}
      onSelect={(suggestion) => {
        save.cancel();
        saveQuery(suggestion.value);
      }}
      onRemove={(suggestion) => {
        save.cancel();
        updateHistory((previous) => previous.filter((item) => item !== suggestion.value));
      }}
    />
  );
}
