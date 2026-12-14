import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { keysetQueryRoots } from "#/shared/lib/keyset-query-keys";
import { keysetDetailQuery } from "#/shared/lib/keysets";
import type { AppSupabaseClient } from "#types/supabase";

export function keysetDetailOptions(supabase: AppSupabaseClient, id: string) {
  // The public catalogue cache depends on the ID, not the transport client.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: [keysetQueryRoots.detail, id],
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await keysetDetailQuery(supabase)
        .eq("id", id)
        .abortSignal(signal)
        .maybeSingle();
      if (error) {
        if (!signal.aborted) console.error("Could not load keyset details.", error);
        throw error;
      }
      if (!data) throw notFound();
      if (!data.profile_info) throw new Error("Missing keyset profile.");
      return data;
    },
  });
}
