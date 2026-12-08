import { useDebouncer } from "@tanstack/react-pacer";
import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import * as v from "valibot";

import { SearchSuggestions } from "#/shared/components/search/search-suggestions";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { normalizeSearchText } from "#/shared/lib/search-text";
import { showSnackbar } from "#/shared/lib/snackbar";
import { sortParamsEntries } from "#/shared/lib/sort";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";
import { keysetSearchOptions, searchResultLimit } from "./-queries";
import { SearchResults } from "./-results";
import { SearchSort } from "./-sort";
import { searchSortBySchema } from "./-sort-constants";

import resultsStyles from "./-results.css?url";

const historyKey = "keycaplendar.search-history";
const historyLimit = 8;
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
  grouped: v.optional(v.fallback(v.boolean(), true), true),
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
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  loaderDeps: ({ search }) => ({
    query: search.query?.trim() ?? "",
    sortBy: search.sortBy,
    sortDir: search.sortDir,
  }),
  loader: async ({ context: { queryClient, supabase }, deps: { query, sortBy, sortDir } }) => {
    if (!query) return { palettes: [] };
    // Query state owns errors so the page keeps its search bar and inline retry.
    const keysets = await queryClient
      .query({
        ...keysetSearchOptions(supabase, query, searchResultLimit, { sortBy, sortDir }),
        staleTime: "static",
      })
      .catch(noop);
    const palettes = new Set(
      keysets?.flatMap(({ seed_color }) => (seed_color ? [seed_color.slice(1)] : [])),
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
        ...(loaderData?.palettes.map((palette) => ({
          rel: "stylesheet",
          href: `/palettes/v1/${palette}.css`,
          precedence: "palette",
        })) ?? []),
      ],
    };
  },
  staticData: {
    appBar: {
      search: <SearchAppBar />,
      actions: <SearchSortAction />,
    },
  },
  component: SearchPage,
});

// oxlint-disable-next-line react/only-export-components
function SearchPage() {
  const { query, sortBy, sortDir, grouped } = Route.useSearch();
  const { supabase, account } = Route.useRouteContext();
  return (
    <SearchResults
      query={query ?? ""}
      supabase={supabase}
      accountId={account?.id ?? null}
      sort={{ sortBy, sortDir }}
      grouped={grouped}
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function SearchSortAction() {
  const { sortBy, sortDir, grouped } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();
  const [selection, setOptimisticSelection] = useOptimistic({ sortBy, sortDir });

  return (
    <SearchSort
      {...selection}
      grouped={grouped}
      onGroupedChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, grouped: next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update grouping.", error));
      }}
      onChange={(nextSelection) =>
        startTransition(async () => {
          setOptimisticSelection(nextSelection);
          try {
            await navigate({
              search: (previous) => ({ ...previous, ...nextSelection }),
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

// oxlint-disable-next-line react/only-export-components
function SearchAppBar() {
  const { query = "" } = Route.useSearch();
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
