import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { Client, type QueryResult, type QueryResultRow } from "pg";

import { getLocalSupabase } from "./local-supabase";

export type DatabaseClient = Pick<DisposableClient, "sql" | typeof Symbol.asyncDispose>;

export type DatabaseFixtures = { localDatabase: DatabaseClient };

class DisposableClient extends Client implements AsyncDisposable {
  sql<Row extends QueryResultRow = QueryResultRow>(
    strings: TemplateStringsArray,
    ...values: Array<unknown>
  ): Promise<QueryResult<Row>> {
    const text = strings.reduce((prev, curr, i) => prev + "$" + i + curr);
    return this.query<Row>({ text, values });
  }

  async [Symbol.asyncDispose]() {
    await this.end();
  }
}

export async function connectDatabase(connectionString: string): Promise<DatabaseClient> {
  const client = new DisposableClient({ connectionString });
  await client.connect();
  return client;
}

export async function makeDbClient(): Promise<DatabaseClient> {
  return connectDatabase(getLocalSupabase().databaseUrl);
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
