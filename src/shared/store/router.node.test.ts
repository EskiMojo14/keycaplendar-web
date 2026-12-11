import { createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test, vi } from "vite-plus/test";

import { showSnackbar } from "#/shared/lib/snackbar";

import { makeStore } from ".";
import { setupReduxIntegration } from "./router";

test("server dehydration preserves router data and adds Redux data", async () => {
  const originalDehydrate = vi.fn<() => Promise<{ query: { dehydrated: boolean } }>>(async () => ({
    query: { dehydrated: true },
  }));
  const router = createRouter({
    routeTree: createRootRoute(),
    dehydrate: originalDehydrate,
  });

  if (!router.isServer) throw new Error("Expected a server router.");

  setupReduxIntegration({ router, store: makeStore() });

  const dehydrate = router.options.dehydrate;

  if (!dehydrate) throw new Error("Expected Redux integration to add a dehydrate callback.");

  await expect(dehydrate()).resolves.toEqual({
    query: { dehydrated: true },
    redux: { state: { snackbars: [] } },
  });
  expect(originalDehydrate).toHaveBeenCalledOnce();
});

test("server dehydration adds Redux data when there is no router callback", async () => {
  const router = createRouter({ routeTree: createRootRoute() });

  if (!router.isServer) throw new Error("Expected a server router.");

  setupReduxIntegration({ router, store: makeStore() });

  const dehydrate = router.options.dehydrate;

  if (!dehydrate) throw new Error("Expected Redux integration to add a dehydrate callback.");

  await expect(dehydrate()).resolves.toEqual({ redux: { state: { snackbars: [] } } });
});

test("server dehydration includes only opted-in messages from its own store", async () => {
  const store = makeStore();
  const otherStore = makeStore();
  const router = createRouter({ routeTree: createRootRoute() });
  if (!router.isServer) throw new Error("Expected a server router.");
  setupReduxIntegration({ router, store });

  store.dispatch(showSnackbar("Local message"));
  store.dispatch(
    showSnackbar({ message: "Local action", action: { label: "Undo", onClick: () => {} } }),
  );
  const id = store.dispatch(showSnackbar({ message: "Server message", serialize: true }));
  store.dispatch(
    showSnackbar({ message: "Another server message", serialize: true, duration: null }),
  );
  otherStore.dispatch(showSnackbar({ message: "Another request", serialize: true }));

  const dehydrate = router.options.dehydrate;
  if (!dehydrate) throw new Error("Expected Redux integration to add a dehydrate callback.");

  const result = await dehydrate();
  expect(result).toEqual({
    redux: {
      state: {
        snackbars: [
          expect.objectContaining({ id, message: "Server message", duration: 5000 }),
          expect.objectContaining({
            message: "Another server message",
            duration: null,
            showCloseButton: true,
          }),
        ],
      },
    },
  });
});
