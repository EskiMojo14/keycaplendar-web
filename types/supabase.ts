import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database as GeneratedDatabase } from "./supabase.gen";

export * from "./supabase.gen";

export type Database = GeneratedDatabase & {
  // The generator omits this metadata; to-many spreads require PostgREST 13+.
  __InternalSupabase: { PostgrestVersion: "13" };
};

export type AppSupabaseClient = SupabaseClient<Database>;
