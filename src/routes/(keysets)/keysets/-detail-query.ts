import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { keysetsQuery } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";

export function keysetDetailOptions(supabase: ReturnType<typeof createClient>, id: string) {
  // The public catalogue cache depends on the ID, not the transport client.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: ["keyset-detail", id],
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await keysetsQuery(supabase)
        .eq("id", id)
        .abortSignal(signal)
        .maybeSingle();
      if (error) {
        if (!signal.aborted) console.error("Could not load keyset details.", error);
        throw error;
      }
      if (!data) throw notFound();
      return data;
    },
  });
}
