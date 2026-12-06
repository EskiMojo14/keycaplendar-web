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

class DisposableClient extends Client implements AsyncDisposable {
  async [Symbol.asyncDispose]() {
    await this.end();
  }
}

export async function makeDbClient() {
  const { databaseUrl } = getLocalSupabase();
  const client = new DisposableClient({ connectionString: databaseUrl });
  await client.connect();
  return client;
}

export const databaseFixtures: Fixtures<
  DatabaseFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  localDatabase: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    await using client = await makeDbClient();
    await provide(client);
  },
};
