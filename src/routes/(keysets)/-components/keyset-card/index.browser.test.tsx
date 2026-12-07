import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { createDisposablePromise } from "#test/common/disposable-promise";
import { katLich } from "#test/common/fixtures/keysets";

import { KeysetCard } from ".";

test("palette stylesheet loading keeps card actions visible and keyboard-accessible", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context unavailable");
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 2, 2);
  const thumbnail = canvas.toDataURL();
  const paletteRequested = Promise.withResolvers<void>();
  using releasePalette = createDisposablePromise();
  network.use(
    http.get("*/palettes/v1/ff0000.css", async () => {
      paletteRequested.resolve();
      await releasePalette.promise;
      return new HttpResponse("", { headers: { "Content-Type": "text/css" } });
    }),
  );
  const save = vi.fn<() => void>();
  const rootRoute = createRootRoute({
    component: () => (
      <Suspense fallback={<p>Loading keyset</p>}>
        <KeysetCard
          keyset={{ ...katLich, thumbnail }}
          actions={<Button onClick={save}>Add to favourites</Button>}
        />
      </Suspense>
    ),
  });
  const keysetRoute = createRoute({ getParentRoute: () => rootRoute, path: "/keysets/$id" });
  const routeTree = rootRoute.addChildren([keysetRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />);
  await paletteRequested.promise;
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "KAT Lich" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Add to favourites" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(save).toHaveBeenCalledOnce();
  expect(router.state.location.pathname).toBe("/");
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => router.state.location.pathname).toBe(`/keysets/${katLich.id}`);
});
