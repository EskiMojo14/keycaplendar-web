import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";

import type { KeysetResultPage } from "#/routes/(keysets)/-result-queries";
import type { RecentKeysetSections } from "#/routes/(keysets)/search/-queries";

/** Takes a keyset out of the cached results under a key, such as one account's search results. */
export function removeFromResults(client: QueryClient, queryKey: QueryKey, keysetId: string) {
  // Search caches its recent keysets beside its results, in a different shape.
  client.setQueriesData<InfiniteData<KeysetResultPage, number> | RecentKeysetSections>(
    { queryKey },
    (previous) => {
      if (!previous) return previous;
      if ("pages" in previous) {
        return {
          ...previous,
          pages: previous.pages.map((page) => ({
            ...page,
            entries: page.entries.filter(({ keyset }) => keyset.id !== keysetId),
          })),
        };
      }
      return {
        added: previous.added.filter(({ id }) => id !== keysetId),
        updated: previous.updated.filter(({ id }) => id !== keysetId),
      };
    },
  );
}
