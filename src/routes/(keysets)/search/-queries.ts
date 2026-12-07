import { queryOptions, skipToken } from "@tanstack/react-query";

import { searchKeysetsQuery } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";

export const searchResultLimit = 10;

export function keysetSearchOptions(
  supabase: ReturnType<typeof createClient>,
  searchTerm: string,
  limit: number,
) {
  // The public catalogue cache depends on the query and limit, not the transport client.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: ["keyset-search", searchTerm, limit],
    retry: 1,
    queryFn: searchTerm
      ? async ({ signal }) => {
          const { data, error } = await searchKeysetsQuery(supabase, searchTerm)
            .limit(limit)
            .abortSignal(signal);
          if (error) {
            if (!signal.aborted) console.error("Could not load keyset search results.", error);
            throw error;
          }
          return data;
        }
      : skipToken,
  });
}
