import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "#types/supabase.gen";

import { getLocalSupabase } from "./local-supabase";

type SupabaseFixtures = {
  localSupabase: ReturnType<typeof getLocalSupabase>;
  supabase: SupabaseClient<Database>;
  supabaseAdmin: SupabaseClient<Database>;
};

export const supabaseFixtures: Fixtures<
  SupabaseFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  localSupabase: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    await provide(getLocalSupabase());
  },
  supabase: async ({ localSupabase }, provide) => {
    const client = createClient<Database>(localSupabase.url, localSupabase.publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await provide(client);
  },
  supabaseAdmin: async ({ localSupabase }, provide) => {
    const client = createClient<Database>(localSupabase.url, localSupabase.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await provide(client);
  },
};
