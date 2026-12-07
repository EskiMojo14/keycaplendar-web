import { useDebouncedValue, useDebouncer } from "@tanstack/react-pacer";
import { noop, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import * as v from "valibot";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { List, ListItem, ListItemAction } from "#/shared/components/list";
import { MenuGroup } from "#/shared/components/menu";
import { SearchSuggestions } from "#/shared/components/search/search-suggestions";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { normalizeSearchText } from "#/shared/lib/search-text";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";
import { keysetSearchOptions, searchResultLimit } from "./-queries";
import { SearchResults } from "./-results";

import resultsStyles from "./-results.css?url";

const historyKey = "keycaplendar.search-history";
const historyLimit = 8;
const suggestionLimit = 8;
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
  loaderDeps: ({ search }) => ({ query: search.query?.trim() ?? "" }),
  loader: async ({ context: { queryClient, supabase }, deps: { query } }) => {
    if (!query) return { palettes: [] };
    // Query state owns errors so the page keeps its search bar and inline retry.
    const keysets = await queryClient
      .query({ ...keysetSearchOptions(supabase, query, searchResultLimit), staleTime: "static" })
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
      actions: (
        <IconButton
          type="button"
          aria-label={copy.sortLabel}
          tooltip={copy.sortLabel}
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={<MdSymbol>sort</MdSymbol>}
        />
      ),
    },
  },
  component: SearchPage,
});

// oxlint-disable-next-line react/only-export-components
function SearchPage() {
  const { query } = Route.useSearch();
  const { supabase } = Route.useRouteContext();
  return <SearchResults query={query ?? ""} supabase={supabase} />;
}

// oxlint-disable-next-line react/only-export-components
function SearchAppBar() {
  const { query = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const [history, setHistory] = useState<Array<string>>([]);
  const [draft, setDraft] = useState(query);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastWrittenQuery = useRef<string | undefined>(undefined);
  const composing = useRef(false);
  const searchTerm = draft.trim();
  const [debouncedTerm] = useDebouncedValue(searchTerm, { wait: 300 });
  const isCurrentTerm = Boolean(searchTerm) && searchTerm === debouncedTerm;
  const suggestionsQuery = useQuery({
    ...keysetSearchOptions(supabase, searchTerm, suggestionLimit),
    enabled: isCurrentTerm,
  });
  const historySuggestions = history.map((value) => ({
    value,
    icon: <MdSymbol>history</MdSymbol>,
  }));
  const seen = new Set(history.map(normalizeSearchText));
  const catalogueSuggestions = [];
  if (isCurrentTerm) {
    for (const keyset of suggestionsQuery.data ?? []) {
      const value = `${keyset.profile} ${keyset.colorway}`;
      const normalized = normalizeSearchText(value);
      if (seen.has(normalized) || !normalized.includes(normalizeSearchText(searchTerm))) continue;
      seen.add(normalized);
      catalogueSuggestions.push({ value, icon: <MdSymbol>search</MdSymbol>, removable: false });
    }
  }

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
      ref={searchRef}
      label={copy.searchLabel}
      name="query"
      value={draft}
      suggestions={historySuggestions}
      suggestionsLabel={copy.recentSearches}
      suggestionGroups={[{ label: copy.suggestions.label, suggestions: catalogueSuggestions }]}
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
    >
      {isCurrentTerm && (suggestionsQuery.isLoading || suggestionsQuery.isError) ? (
        <MenuGroup aria-label={copy.searchLabel}>
          <List variant="standard" aria-label={copy.searchLabel}>
            {suggestionsQuery.isLoading && <ListItem>{copy.suggestions.loading}</ListItem>}
            {suggestionsQuery.isError && (
              <ListItem supporting={<output>{copy.suggestions.error}</output>}>
                <ListItemAction
                  onClick={() => {
                    searchRef.current?.focus();
                    void suggestionsQuery.refetch();
                  }}
                >
                  {copy.suggestions.retry}
                </ListItemAction>
              </ListItem>
            )}
          </List>
        </MenuGroup>
      ) : null}
    </SearchSuggestions>
  );
}
