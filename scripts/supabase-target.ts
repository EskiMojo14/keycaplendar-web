import { createClient } from "@supabase/supabase-js";
import * as v from "valibot";

import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase";

import { readEnvOrAsk } from "./prompt";

/**
 * The Supabase project a script works on: local Supabase, or with `remote` the
 * project named by SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL, which
 * are asked for at a terminal when unset.
 */
export async function readSupabaseTarget(remote: boolean) {
  if (!remote) {
    const local = getLocalSupabase();
    return { url: local.url, secretKey: local.serviceRoleKey, databaseUrl: local.databaseUrl };
  }
  const url = v.pipe(v.string(), v.url());
  return {
    url: v.parse(url, await readEnvOrAsk("SUPABASE_URL", { secret: false })),
    secretKey: await readEnvOrAsk("SUPABASE_SECRET_KEY", { secret: true }),
    databaseUrl: v.parse(url, await readEnvOrAsk("DATABASE_URL", { secret: true })),
  };
}

export function createSecretClient(target: { url: string; secretKey: string }) {
  return createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
