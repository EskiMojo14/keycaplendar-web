import { QueryClient, queryOptions } from "@tanstack/react-query";
import { expect, test } from "vite-plus/test";

import {
  getQueryDataForRender,
  preloadQuery,
  queryWithBackgroundRefresh,
} from "#/shared/lib/query";

function themeQuery(theme: string) {
  const request = Promise.withResolvers<string>();
  let reads = 0;
  function readTheme() {
    reads += 1;
    return request.promise;
  }
  const options = queryOptions({ queryKey: ["theme"], queryFn: readTheme, staleTime: 60_000 });
  return {
    options,
    respond: () => request.resolve(theme),
    get reads() {
      return reads;
    },
  };
}

test("waits for data that is not cached yet", async () => {
  const client = new QueryClient();
  const query = themeQuery("dark");

  const read = queryWithBackgroundRefresh(client, query.options);
  query.respond();

  await expect(read).resolves.toBe("dark");
  expect(query.reads).toBe(1);
});

test("returns fresh cached data without a request", async () => {
  const client = new QueryClient();
  const query = themeQuery("dark");
  client.setQueryData(query.options.queryKey, "light");

  await expect(queryWithBackgroundRefresh(client, query.options)).resolves.toBe("light");
  expect(query.reads).toBe(0);
});

test("returns stale cached data straight away and refreshes it in the background", async () => {
  const client = new QueryClient();
  const query = themeQuery("dark");
  client.setQueryData(query.options.queryKey, "light", { updatedAt: Date.now() - 120_000 });

  // The refresh is still pending, so a read that waited for it would not resolve.
  await expect(queryWithBackgroundRefresh(client, query.options)).resolves.toBe("light");
  expect(query.reads).toBe(1);

  query.respond();
  await expect.poll(() => client.getQueryData(query.options.queryKey)).toBe("dark");
});

test("waits for explicitly invalidated data so callers can force a fresh read", async () => {
  const client = new QueryClient();
  const query = themeQuery("dark");
  client.setQueryData(query.options.queryKey, "light");
  await client.invalidateQueries({ queryKey: query.options.queryKey, refetchType: "none" });

  const read = queryWithBackgroundRefresh(client, query.options);
  query.respond();

  await expect(read).resolves.toBe("dark");
});

test("resets a failed query without data so a suspense hook fetches it again", async () => {
  const client = new QueryClient();
  const options = queryOptions({
    queryKey: ["theme"],
    queryFn: (): Promise<string> => Promise.reject(new Error("Offline")),
  });
  await client.query(options).catch(() => undefined);

  expect(getQueryDataForRender(client, options.queryKey)).toBeUndefined();
  expect(client.getQueryState(options.queryKey)?.status).toBe("pending");
});

test("clears a preload that fails on the server so the render fetches it again", async () => {
  const client = new QueryClient();
  let reads = 0;
  function readTheme() {
    reads += 1;
    return reads === 1 ? Promise.reject(new Error("Offline")) : Promise.resolve("dark");
  }
  const options = queryOptions({ queryKey: ["theme"], queryFn: readTheme });

  preloadQuery(client, options);

  await expect
    .poll(() => client.getQueryState(options.queryKey))
    .toMatchObject({ status: "pending", fetchStatus: "idle" });
  await expect(client.query(options)).resolves.toBe("dark");
});

test("keeps a failed query that still has data", async () => {
  const client = new QueryClient();
  const options = queryOptions({
    queryKey: ["theme"],
    queryFn: (): Promise<string> => Promise.reject(new Error("Offline")),
  });
  client.setQueryData(options.queryKey, "light", { updatedAt: 0 });
  await client.query(options).catch(() => undefined);

  expect(getQueryDataForRender(client, options.queryKey)).toBe("light");
  expect(client.getQueryState(options.queryKey)?.status).toBe("error");
});
