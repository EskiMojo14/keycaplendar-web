import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { Client, type QueryResult, type QueryResultRow } from "pg";
import sql from "sql-template-strings";

import { getLocalSupabase } from "./local-supabase";

export type DatabaseClient = Pick<DisposableClient, "sql" | typeof Symbol.asyncDispose>;

export type DatabaseFixtures = { localDatabase: DatabaseClient };

class DisposableClient extends Client implements AsyncDisposable {
  sql<Row extends QueryResultRow = QueryResultRow>(
    strings: TemplateStringsArray,
    ...values: Array<unknown>
  ): Promise<QueryResult<Row>> {
    const statement = sql(strings, ...values);
    return this.query<Row>(statement);
  }

  async [Symbol.asyncDispose]() {
    await this.end();
  }
}

export async function makeDbClient(): Promise<DatabaseClient> {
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
