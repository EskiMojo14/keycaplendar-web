import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { KeysetResultPage } from "#/routes/(keysets)/-result-queries";
import * as copy from "#/routes/(keysets)/search/-copy";
import {
  favouriteKeysetsAccountOptions,
  favouriteKeysetsBatchSize,
  favouriteKeysetsOptions,
} from "#/routes/(keysets)/search/-queries";
import type { AppSupabaseClient } from "#types/supabase";

export function useFavourites(
  supabase: AppSupabaseClient,
  accountId: string | null,
  pages: ReadonlyArray<KeysetResultPage>,
) {
  const queryClient = useQueryClient();
  const batches = useMemo(() => {
    const seen = new Set<string>();
    const result: Array<Array<string>> = [];
    for (const page of pages) {
      const ids: Array<string> = [];
      for (const { keyset } of page.entries) {
        if (seen.has(keyset.id)) continue;
        seen.add(keyset.id);
        ids.push(keyset.id);
      }
      for (let offset = 0; offset < ids.length; offset += favouriteKeysetsBatchSize) {
        result.push(ids.slice(offset, offset + favouriteKeysetsBatchSize));
      }
    }
    return result;
  }, [pages]);
  // Optional actions must settle independently rather than suspend the catalogue.
  const queries = useQueries({
    queries: accountId
      ? batches.map((ids) => ({
          ...favouriteKeysetsOptions(supabase, accountId, ids),
          throwOnError: false,
        }))
      : [],
  });
  const retry = useCallback(
    () =>
      queryClient.refetchQueries({
        queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        type: "active",
        predicate: (query) => query.state.status === "error",
      }),
    [accountId, queryClient],
  );
  const favourites = new Map<string, boolean>();
  let failed = false;
  let errorUpdatedAt = 0;
  for (const [index, ids] of batches.entries()) {
    const query = queries[index];
    if (!query) continue;
    if (query.isError || (query.isPending && query.errorUpdatedAt > 0)) {
      failed = true;
      errorUpdatedAt = Math.max(errorUpdatedAt, query.errorUpdatedAt);
    }
    if (!query.data) continue;
    const selected = new Set(query.data);
    for (const id of ids) favourites.set(id, selected.has(id));
  }
  useFetchErrorSnackbar({
    failed,
    errorUpdatedAt,
    message: copy.favourites.loadError,
    retryLabel: copy.favourites.retry,
    retry,
  });
  return favourites;
}
