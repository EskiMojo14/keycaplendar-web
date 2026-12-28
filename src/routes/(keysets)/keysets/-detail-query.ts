import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { keysetDetailQuery } from "#/shared/lib/keysets";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import type { AppSupabaseClient } from "#types/supabase";

export function keysetDetailOptions(supabase: AppSupabaseClient, id: string) {
  // The public catalogue cache depends on the ID, not the transport client.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: [keysetQueryRoots.detail, id],
    retry: 1,
    // Don't consume the abort signal. The detail loader awaits this fetch while the cached page
    // renders, and the last observer leaving would cancel a fetch that consumed it and revert
    // the query, resolving the loader with outdated details for the app shell's palette.
    queryFn: async () => {
      const { data, error } = await keysetDetailQuery(supabase)
        .eq("id", id)
        .order("region_name", { referencedTable: "listings.listing_regions" })
        .maybeSingle();
      if (error) {
        console.error("Could not load keyset details.", error);
        throw error;
      }
      if (!data) throw notFound();
      return data;
    },
  });
}
