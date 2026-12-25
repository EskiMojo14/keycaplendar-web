import { QueryClient, QueryClientProvider, useSuspenseQuery } from "@tanstack/react-query";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { mockServerFn } from "#test/browser/msw";
import { createDisposablePromise } from "#test/common/disposable-promise";

import {
  getUnseenUpdates,
  getUnseenUpdatesFn,
  loadUnseenUpdates,
  markUpdatesSeenFn,
  useMarkUpdatesSeen,
} from "./-seen";

function UnseenCount() {
  const { data: unseen } = useSuspenseQuery(getUnseenUpdates());
  return <p>Unseen: {unseen ?? "all"}</p>;
}

function SeenPost({ date }: { date: string }) {
  useMarkUpdatesSeen(date);
  return <UnseenCount />;
}

test("a count that can't load leaves the badge out instead of failing the page", async () => {
  using consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  network.use(
    mockServerFn(getUnseenUpdatesFn, () => {
      throw new Error("Unavailable");
    }),
  );
  const queryClient = new QueryClient();
  await loadUnseenUpdates(queryClient);
  expect(consoleError).toHaveBeenCalledOnce();

  await page.render(
    <QueryClientProvider client={queryClient}>
      <UnseenCount />
    </QueryClientProvider>,
  );
  await expect.element(page.getByText("Unseen: 0")).toBeVisible();
});

test("opening an older post straight after a newer one keeps the newer one seen", async () => {
  const newest = "2026-11-02";
  const older = "2026-09-18";
  const probe = "2000-01-01";
  using newestResponse = createDisposablePromise();
  using olderResponse = createDisposablePromise();
  // Stands in for the cookie, which each request carries as it was when the request was sent.
  let seen: string | null = null;
  const requests: Array<string> = [];
  network.use(
    mockServerFn(markUpdatesSeenFn, async (date) => {
      if (date === probe) return null;
      const sentWith = seen;
      requests.push(date);
      await (date === newest ? newestResponse : olderResponse).promise;
      if (sentWith === null || date > sentWith) seen = date;
      return seen === newest ? 0 : 1;
    }),
  );
  const queryClient = new QueryClient();
  queryClient.setQueryData(getUnseenUpdates().queryKey, null);
  const seenPost = (date: string) => (
    <QueryClientProvider client={queryClient}>
      <SeenPost date={date} />
    </QueryClientProvider>
  );

  const screen = await page.render(seenPost(newest));
  await expect.poll(() => requests).toEqual([newest]);
  await screen.rerender(seenPost(older));
  // A round trip gives the older date time to arrive, if it was sent without waiting.
  await markUpdatesSeenFn({ data: probe });
  newestResponse.resolve();
  await expect.element(page.getByText("Unseen: 0")).toBeVisible();
  await expect.poll(() => requests).toEqual([newest, older]);
  olderResponse.resolve();
  await expect.poll(() => queryClient.isMutating()).toBe(0);
  await expect.element(page.getByText("Unseen: 0")).toBeVisible();
});
