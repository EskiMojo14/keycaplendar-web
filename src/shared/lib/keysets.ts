import type { QueryData } from "@supabase/supabase-js";

import type { AppSupabaseClient } from "#types/supabase";

const keysetColumns = "*, ...designers(designers:username)";

export function keysetsQuery(supabase: AppSupabaseClient) {
  return supabase.from("keysets_with_status").select(keysetColumns);
}

export function searchKeysetsQuery(
  supabase: AppSupabaseClient,
  searchTerm: string,
  accountId: string | null = null,
) {
  const query = supabase.rpc("search_keysets", { p_query: searchTerm });
  if (!accountId) return query.select(keysetColumns);
  return query
    .select("*, ...designers(designers:username), hidden:user_keysets()")
    .eq("hidden.user_id", accountId)
    .eq("hidden.category", "hidden")
    .is("hidden", null);
}

export type Keyset = QueryData<ReturnType<typeof keysetsQuery>>[number] & {
  /** Included by catalogue result queries, which support vendor grouping. */
  vendors?: Array<string> | null;
};
