import type { QueryData, SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "#types/supabase";

const keysetColumns = "*, ...designers(designers:username)";

export function keysetsQuery(supabase: SupabaseClient<Database>) {
  return supabase.from("keysets_with_status").select(keysetColumns);
}

export function searchKeysetsQuery(supabase: SupabaseClient<Database>, searchTerm: string) {
  return supabase.rpc("search_keysets", { p_query: searchTerm }).select(keysetColumns);
}

export type Keyset = QueryData<ReturnType<typeof keysetsQuery>>[number];
