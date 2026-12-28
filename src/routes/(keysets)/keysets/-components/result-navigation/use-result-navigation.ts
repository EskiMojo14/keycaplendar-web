import { useHotkeys } from "@tanstack/react-hotkeys";
import { useInfiniteQuery } from "@tanstack/react-query";
import { getRouteApi, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import {
  keysetOccurrence,
  type KeysetGridEntry,
} from "#/routes/(keysets)/-components/keyset-group";
import * as paginationCopy from "#/routes/(keysets)/-components/keyset-pagination/copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  keysetResultsOptionsFromKey,
  type KeysetResultsKey,
} from "#/routes/(keysets)/-result-queries";
import { mainSelector } from "#/shared/components/navigation-rail/main-selector";

import { isInHorizontalScroller } from "./horizontal-scroll";
import { resultLinkOptions, type ResultDirection, type ResultLink } from "./link-options";
import { useSwipe } from "./use-swipe";

const routeApi = getRouteApi("/(keysets)/keysets/$id/{-$displayName}");

/** The nearest entry for a different keyset, as one can end a group and start the next. */
function findNeighbour(
  entries: Array<KeysetGridEntry>,
  occurrence: string | undefined,
  direction: ResultDirection,
) {
  const index = entries.findIndex((entry) => keysetOccurrence(entry) === occurrence);
  const id = entries[index]?.keyset.id;
  if (id === undefined) return undefined;
  const others =
    direction === "next" ? entries.slice(index + 1) : entries.slice(0, index).toReversed();
  return others.find(({ keyset }) => keyset.id !== id);
}

/** Focus is where the browser or a modal uses the arrow keys itself. */
function arrowKeysInUse() {
  const { activeElement } = document;
  return !!(
    document.querySelector("dialog:modal") ||
    activeElement?.closest(".m3e-carousel") ||
    (activeElement && isInHorizontalScroller(activeElement, document.querySelector(mainSelector)))
  );
}

// Queries need a key, so this one stands in when the details weren't opened from results.
const noResultsKey: KeysetResultsKey = [
  "no-keyset-results",
  null,
  { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "none" },
  0,
];

/**
 * The results that the keyset on screen was opened from, and its place in them. The location changes
 * as soon as a navigation starts, so keep the last values until the new page replaces this one.
 */
function useResultOrigin() {
  const id = routeApi.useParams({ select: (params) => params.id });
  const location = useLocation();
  const [state, setState] = useState(location.state);
  const isCurrent = location.pathname.startsWith(`/keysets/${encodeURIComponent(id)}/`);
  if (isCurrent && state !== location.state) setState(location.state);
  return { resultsKey: state.keysetResults, origin: state.keysetDetailOrigin };
}

/**
 * Moves through the results that the details were opened from, with the arrow keys, by swiping, or
 * with the returned links.
 */
export function useResultNavigation() {
  const { resultsKey: openedFrom, origin } = useResultOrigin();
  const router = useRouter();
  const { supabase, account } = routeApi.useRouteContext();
  // Signing out in another tab leaves these details open, with that account's results in history.
  const resultsKey = openedFrom?.[1] === (account?.id ?? null) ? openedFrom : undefined;
  // Keeps the loaded results cached and up to date. They're gone after a reload, when there is
  // nothing to move through, so this must not suspend or fetch them then.
  const results = useInfiniteQuery({
    ...keysetResultsOptionsFromKey(supabase, resultsKey ?? noResultsKey),
    enabled: ({ state }) => state.data !== undefined,
  });
  const loaded = useMemo(
    () => results.data?.pages.flatMap((page) => page.entries) ?? [],
    [results.data],
  );
  // Hiding this keyset removes it from the results, so keep its place until moving away.
  const [entries, setEntries] = useState(loaded);
  const isLoaded = loaded.some((entry) => keysetOccurrence(entry) === origin?.occurrence);
  if (isLoaded && loaded !== entries) setEntries(loaded);
  useFetchErrorSnackbar({
    failed: results.isError,
    errorUpdatedAt: results.errorUpdatedAt,
    message: paginationCopy.moreError,
    retryLabel: paginationCopy.retry,
    retry: results.isFetchNextPageError ? results.fetchNextPage : results.refetch,
  });

  function getLink(direction: ResultDirection, from = origin): ResultLink | undefined {
    const entry = findNeighbour(entries, from?.occurrence, direction);
    if (!entry || !resultsKey) return undefined;
    return { direction, entry, resultsKey, locationKey: from?.locationKey };
  }

  const previous = getLink("previous");
  const next = getLink("next");
  const { hasNextPage, isFetching, isError, fetchNextPage } = results;
  // Loading more while the results are out of date would skip any that have changed page.
  const needsNextPage = isLoaded && !next && hasNextPage && !isFetching && !isError;
  useEffect(() => {
    if (needsNextPage) void fetchNextPage();
  }, [needsNextPage, fetchNextPage]);

  function moveTowards(side: "left" | "right") {
    const rtl = getComputedStyle(document.documentElement).direction === "rtl";
    // The rendered location can lag behind a quick second press.
    const { keysetDetailOrigin } = router.latestLocation.state;
    if (!keysetDetailOrigin) return;
    const link = getLink((side === "left") === rtl ? "next" : "previous", keysetDetailOrigin);
    if (link) void router.navigate(resultLinkOptions(link));
  }

  useHotkeys(
    [
      { hotkey: "ArrowLeft", callback: () => moveTowards("left") },
      { hotkey: "ArrowRight", callback: () => moveTowards("right") },
    ],
    {
      enabled: () => !!resultsKey && !arrowKeysInUse(),
      ignoreInputs: true,
      ignoreDefaultPrevented: true,
      requireReset: true,
      // The lightbox registers the same keys, but only one of them is enabled at a time.
      conflictBehavior: "allow",
    },
  );

  // Swiping drags the page, so the next keyset comes from the opposite side.
  const swipeHandlers = useSwipe((side) => moveTowards(side === "left" ? "right" : "left"));

  return { previous, next, swipeHandlers: resultsKey && swipeHandlers };
}
