import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import type { AppSupabaseClient, Database } from "#types/supabase";

import { getE2eSupabase } from "./local-supabase";

type SupabaseFixtures = {
  localSupabase: ReturnType<typeof getE2eSupabase>;
  supabase: AppSupabaseClient;
  supabaseAdmin: AppSupabaseClient;
};

export const supabaseFixtures: Fixtures<
  SupabaseFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  localSupabase: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    await provide(getE2eSupabase());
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
