import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { Client } from "pg";

import { getLocalSupabase } from "./local-supabase";

export type DatabaseFixtures = { localDatabase: Client };

export const databaseFixtures: Fixtures<
  DatabaseFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  localDatabase: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    const supabase = getLocalSupabase();
    const client = new Client({ connectionString: supabase.databaseUrl });
    await client.connect();
    try {
      await provide(client);
    } finally {
      await client.end();
    }
  },
};
