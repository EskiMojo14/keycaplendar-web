import { QueryClient, queryOptions } from "@tanstack/react-query";
import { expect, test } from "vite-plus/test";

import { queryWithBackgroundRefresh } from "#/shared/lib/query";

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
