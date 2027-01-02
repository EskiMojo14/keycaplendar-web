import { createClient } from "@supabase/supabase-js";
import { QueryClient, queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { network } from "virtual:msw";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { SnackbarHost } from "#/shared/components/snackbar";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import { createDisposablePromise } from "#test/common/disposable-promise";
import { katLich } from "#test/common/fixtures/keysets";
import type { Database } from "#types/supabase";

import { DetailActions } from ".";
import * as copy from "./copy";
import { useDeleteKeyset } from "./use-delete-keyset";

import "#/routes/(keysets)/keysets/-components/keyset-detail/index.css";

const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const name = "KAT Lich";

function Details() {
  const { onDelete } = useDeleteKeyset(supabase, { id: katLich.id, name });
  return <button onClick={onDelete}>{copy.deleteKeyset}</button>;
}

interface RenderDeletionOptions {
  queryClient: QueryClient;
  countKeysets?: () => number;
}

/** Renders a page that deletes a keyset, and a statistics page that counts keysets. */
async function renderDeletion({ queryClient, countKeysets = () => 0 }: RenderDeletionOptions) {
  const countOptions = queryOptions({
    queryKey: [keysetQueryRoots.statistics],
    queryFn: () => countKeysets(),
  });
  function Count() {
    const { data } = useSuspenseQuery(countOptions);
    return <p>Keysets: {data}</p>;
  }
  const root = createRootRoute({ component: Outlet });
  const details = createRoute({
    getParentRoute: () => root,
    path: "/keysets/$id",
    component: Details,
  });
  const statistics = createRoute({
    getParentRoute: () => root,
    path: "/statistics",
    component: () => (
      <Suspense>
        <Count />
      </Suspense>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([details, statistics]),
    history: createMemoryHistory({ initialEntries: ["/statistics", "/keysets/example"] }),
  });
  await page.renderWithProviders(
    <>
      <RouterProvider router={router} />
      <SnackbarHost />
    </>,
    { queryClient },
  );
  return router;
}

async function confirmDeletion() {
  await page.getByRole("button", { name: copy.deleteKeyset }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.deletion.confirm, exact: true })
    .click();
}

test("a page opened while a keyset is being deleted reloads without it", async () => {
  using requested = createDisposablePromise();
  using response = createDisposablePromise();
  let count = 2;
  network.use(
    http.post("*/rest/v1/rpc/delete_keyset", async () => {
      requested.resolve();
      await response.promise;
      count = 1;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const router = await renderDeletion({
    queryClient: new QueryClient(),
    countKeysets: () => count,
  });
  await confirmDeletion();
  await requested.promise;
  router.history.push("/statistics");
  await expect.element(page.getByText("Keysets: 2")).toBeVisible();

  response.resolve();
  await expect.element(page.getByText("Keysets: 1")).toBeVisible();
});

test("results requested before a deletion don't bring the keyset back", async () => {
  using staleResponse = createDisposablePromise();
  network.use(
    http.post("*/rest/v1/rpc/delete_keyset", () => new HttpResponse(null, { status: 204 })),
  );
  const queryClient = new QueryClient();
  const queryKey = [...keysetSearchAccountKey(null), "results"];
  const results = { pages: [{ entries: [{ keyset: katLich }] }], pageParams: [0] };
  queryClient.setQueryData(queryKey, results);
  await renderDeletion({ queryClient });
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  const resultOptions = queryOptions({
    queryKey,
    queryFn: async () => {
      await staleResponse.promise;
      return results;
    },
  });
  const refetch = queryClient.query({ ...resultOptions, staleTime: 0 });

  await confirmDeletion();
  await expect.element(page.getByText(copy.deletion.deleted(name)).first()).toBeVisible();
  staleResponse.resolve();
  await refetch;
  expect(queryClient.getQueryData(queryKey)).toMatchObject({ pages: [{ entries: [] }] });
  expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
});

interface ActionsProps {
  deleting: boolean;
}

function Actions({ deleting }: ActionsProps) {
  return (
    <>
      <DetailActions
        supabase={supabase}
        accountId="account"
        creator={{ name: "Editor" }}
        keysetId={katLich.id}
        shareUrl="https://example.test/keysets/example"
        seedColor={null}
        canEdit
        onDelete={() => {}}
        deleting={deleting}
      />
      <SnackbarHost />
    </>
  );
}

test("deleting keeps focus in the toolbar when saved-set status failed to load", async () => {
  network.use(http.get("*/rest/v1/*", () => HttpResponse.json({}, { status: 400 })));
  const { rerender } = await page.renderWithProviders(<Actions deleting={false} />);
  await expect.element(page.getByText(copy.savedSets.loadError).first()).toBeVisible();
  const edit = page.getByRole("link", { name: copy.editKeyset }).first();
  edit.element().focus();
  await rerender(<Actions deleting />);
  await expect.element(edit).toHaveFocus();
});
