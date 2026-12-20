import { createClient } from "@supabase/supabase-js";
import * as v from "valibot";

import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase";

/**
 * The Supabase project a script works on: local Supabase, or with `remote` the
 * project named by SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL.
 */
export function readSupabaseTarget(remote: boolean) {
  if (!remote) {
    const local = getLocalSupabase();
    return { url: local.url, secretKey: local.serviceRoleKey, databaseUrl: local.databaseUrl };
  }
  // Tooling may read the process environment directly; see AGENTS.md.
  const env = v.parse(
    v.object({
      SUPABASE_URL: v.pipe(v.string(), v.url()),
      SUPABASE_SECRET_KEY: v.pipe(v.string(), v.minLength(1)),
      DATABASE_URL: v.pipe(v.string(), v.url()),
    }),
    process.env,
  );
  return {
    url: env.SUPABASE_URL,
    secretKey: env.SUPABASE_SECRET_KEY,
    databaseUrl: env.DATABASE_URL,
  };
}

export function createSecretClient(target: { url: string; secretKey: string }) {
  return createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
