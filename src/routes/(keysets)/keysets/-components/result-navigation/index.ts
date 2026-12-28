import { useHotkeys } from "@tanstack/react-hotkeys";
import { useInfiniteQuery } from "@tanstack/react-query";
import { getRouteApi, useLocation, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import {
  keysetOccurrence,
  type KeysetGridEntry,
} from "#/routes/(keysets)/-components/keyset-group";
import * as paginationCopy from "#/routes/(keysets)/-components/keyset-pagination/copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import {
  keysetResultsOptionsFromKey,
  type KeysetResultsKey,
} from "#/routes/(keysets)/-result-queries";

import { isInHorizontalScroller } from "./horizontal-scroll";

const routeApi = getRouteApi("/(keysets)/keysets/$id/{-$displayName}");

type Direction = -1 | 1;

/** The nearest entry for a different keyset, as one can end a group and start the next. */
function findNeighbour(entries: Array<KeysetGridEntry>, index: number, direction: Direction) {
  const id = entries[index]?.keyset.id;
  let next = index + direction;
  while (entries[next]?.keyset.id === id && entries[next]) next += direction;
  return entries[next];
}

/** Focus is where the browser or a modal uses the arrow keys itself. */
function arrowKeysInUse() {
  const { activeElement } = document;
  return !!(
    document.querySelector("dialog:modal") ||
    activeElement?.closest(".m3e-carousel") ||
    (activeElement && isInHorizontalScroller(activeElement, document.querySelector("main")))
  );
}

// Queries need a key, so this one stands in when the details weren't opened from results.
const noResultsKey: KeysetResultsKey = [
  "no-keyset-results",
  null,
  { sort: { sortBy: "name", sortDir: "asc" }, groupBy: "none" },
  0,
];

/** Moves through the results that the details were opened from with the arrow keys. */
export function useResultNavigation() {
  const openedFrom = useLocation({ select: ({ state }) => state.keysetResults });
  const router = useRouter();
  const { supabase, account } = routeApi.useRouteContext();
  // Signing out in another tab leaves these details open, with that account's results in history.
  const resultsKey = openedFrom?.[1] === (account?.id ?? null) ? openedFrom : undefined;
  const occurrence = useLocation({ select: ({ state }) => state.keysetDetailOrigin?.occurrence });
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
  if (loaded !== entries && loaded.some((entry) => keysetOccurrence(entry) === occurrence)) {
    setEntries(loaded);
  }
  useFetchErrorSnackbar({
    failed: results.isError,
    errorUpdatedAt: results.errorUpdatedAt,
    message: paginationCopy.moreError,
    retryLabel: paginationCopy.retry,
    retry: results.isFetchNextPageError ? results.fetchNextPage : results.refetch,
  });

  async function move(direction: Direction) {
    // The rendered location can lag behind a quick second press.
    const origin = router.latestLocation.state.keysetDetailOrigin;
    const index = entries.findIndex((entry) => keysetOccurrence(entry) === origin?.occurrence);
    const current = entries[index];
    if (!origin || !current) return;

    let target = findNeighbour(entries, index, direction);
    // Loading more while the results are out of date would skip any that have changed page.
    const canLoadMore = results.hasNextPage && !results.isFetching && !results.isRefetchError;
    if (!target && direction === 1 && canLoadMore) {
      const pageCount = results.data?.pages.length ?? 0;
      const { data } = await results.fetchNextPage();
      const { keysetDetailOrigin } = router.latestLocation.state;
      if (keysetDetailOrigin?.occurrence !== origin.occurrence) return;
      target = data?.pages
        .slice(pageCount)
        .flatMap((page) => page.entries)
        .find(({ keyset }) => keyset.id !== current.keyset.id);
    }
    if (!target) return;

    await router.navigate({
      to: "/keysets/$id/{-$displayName}",
      params: { id: target.keyset.id, displayName: keysetNameCopy.name(target.keyset) },
      state: {
        keysetDetailOrigin: { ...origin, occurrence: keysetOccurrence(target) },
        keysetResults: resultsKey,
      },
      // Back returns to the results in one step.
      replace: true,
      viewTransition: { types: [direction === 1 ? "keyset-next" : "keyset-previous"] },
    });
  }

  function moveTowards(side: "left" | "right") {
    const rtl = getComputedStyle(document.documentElement).direction === "rtl";
    void move((side === "left") === rtl ? 1 : -1);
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
}
