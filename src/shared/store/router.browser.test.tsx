import { createListenerMiddleware } from "@reduxjs/toolkit";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  RouterProvider,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import { showSnackbar } from "#/shared/lib/snackbar";

import { makeStore } from ".";
import { hydrated } from "./actions";
import { useAppSelector, useAppStore } from "./hooks";
import { setupReduxIntegration, type DehydratedReduxOpts } from "./router";
import { modalOpened, selectModalOpen } from "./ui";

interface StoreStatusProps {
  expectedStore: ReturnType<typeof makeStore>;
}

interface ExistingWrapProps {
  children: ReactNode;
}

function StoreStatus({ expectedStore }: StoreStatusProps) {
  const store = useAppStore();
  const state = useAppSelector((currentState) => currentState);
  const hasExpectedStore = store === expectedStore && state === store.getState();

  return <p>Store provided: {hasExpectedStore ? "yes" : "no"}</p>;
}

function ExistingWrap({ children }: ExistingWrapProps) {
  return <section aria-label="Existing router wrapper">{children}</section>;
}

test("router integration preserves its wrapper and provides its store", async () => {
  const store = makeStore();
  const rootRoute = createRootRoute({
    component: () => <StoreStatus expectedStore={store} />,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute,
    Wrap: ExistingWrap,
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });

  await page.render(<RouterProvider router={router} />);

  await expect.element(page.getByRole("region", { name: "Existing router wrapper" })).toBeVisible();
  await expect.element(page.getByText("Store provided: yes")).toBeVisible();
});

test("client hydration waits for router hydration before dispatching Redux hydration", async () => {
  const events: Array<string> = [];
  const receivedReduxPayloads: Array<DehydratedReduxOpts> = [];
  const listenerMiddleware = createListenerMiddleware();
  listenerMiddleware.startListening({
    actionCreator: hydrated,
    effect: (action) => {
      events.push("redux");
      receivedReduxPayloads.push(action.payload);
    },
  });
  const store = makeStore(undefined, listenerMiddleware);
  const originalHydrate = vi.fn<() => Promise<void>>(async () => {
    events.push("router:start");
    await Promise.resolve();
    events.push("router:complete");
  });
  const router = createRouter({
    routeTree: createRootRoute(),
    hydrate: originalHydrate,
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });

  const hydrate = router.options.hydrate;

  if (!hydrate) throw new Error("Expected Redux integration to add a hydrate callback.");

  const reduxOpts = { state: { snackbars: [] } };
  await hydrate({ redux: reduxOpts });

  expect(events).toEqualSequence("router:start", "router:complete", "redux");
  expect(receivedReduxPayloads).toEqual([reduxOpts]);
  expect(originalHydrate).toHaveBeenCalledOnce();
});

test("displays opted-in server messages after router hydration", async () => {
  const serverStore = makeStore();
  const serverRouter = createRouter({ routeTree: createRootRoute(), isServer: true });
  setupReduxIntegration({ router: serverRouter, store: serverStore });
  serverStore.dispatch(showSnackbar("Server-only message"));
  serverStore.dispatch(
    showSnackbar({ message: "Saved on the server", serialize: true, duration: null }),
  );
  serverStore.dispatch(showSnackbar({ message: "Also saved", serialize: true, duration: null }));

  const dehydrate = serverRouter.options.dehydrate;
  if (!dehydrate) throw new Error("Expected Redux integration to add a dehydrate callback.");
  const payload = structuredClone(await dehydrate());

  const clientStore = makeStore();
  const clientRouter = createRouter({ routeTree: createRootRoute(), isServer: false });
  setupReduxIntegration({ router: clientRouter, store: clientStore });
  const hydrate = clientRouter.options.hydrate;
  if (!hydrate) throw new Error("Expected Redux integration to add a hydrate callback.");
  await hydrate(payload);

  await page.render(
    <Provider store={clientStore}>
      <SnackbarHost />
    </Provider>,
  );
  await expect.element(page.getByText("Saved on the server", { exact: true })).toBeVisible();
  await expect
    .element(page.getByText("Server-only message", { exact: true }))
    .not.toBeInTheDocument();
  await expect.element(page.getByText("Also saved", { exact: true })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect
    .element(page.getByText("Saved on the server", { exact: true }))
    .not.toBeInTheDocument();
  await expect.element(page.getByText("Also saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect.element(page.getByText("Also saved", { exact: true })).not.toBeInTheDocument();
});

test("client hydration skips Redux dispatch when there is no Redux payload", async () => {
  const router = createRouter({ routeTree: createRootRoute() });

  if (router.isServer) throw new Error("Expected a browser router.");

  const store = makeStore();
  using dispatch = vi.spyOn(store, "dispatch");

  setupReduxIntegration({ router, store });

  const hydrate = router.options.hydrate;

  if (!hydrate) throw new Error("Expected Redux integration to add a hydrate callback.");

  await hydrate({});

  expect(dispatch).not.toHaveBeenCalled();
});

test("closes modals when navigation leaves the page, but not when it changes params or search", async () => {
  const store = makeStore();
  const rootRoute = createRootRoute();
  const tabRoute = createRoute({ getParentRoute: () => rootRoute, path: "/{-$tab}" });
  const manageRoute = createRoute({ getParentRoute: () => rootRoute, path: "/manage" });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([tabRoute, manageRoute]),
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });
  await router.load();
  store.dispatch(modalOpened("exploreFilters"));

  await router.navigate({ to: "/{-$tab}", params: { tab: "timeline" } });
  expect(selectModalOpen(store.getState(), "exploreFilters")).toBe(true);

  await router.navigate({ to: "/{-$tab}", params: { tab: "timeline" }, search: { q: "retro" } });
  expect(selectModalOpen(store.getState(), "exploreFilters")).toBe(true);

  await router.navigate({ to: "/manage" });
  expect(selectModalOpen(store.getState(), "exploreFilters")).toBe(false);
});

test("keeps modals open between the children of a single-page route, but not on leaving it", async () => {
  const store = makeStore();
  const rootRoute = createRootRoute();
  const statisticsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/statistics",
    staticData: { singlePage: true },
  });
  const statusRoute = createRoute({ getParentRoute: () => statisticsRoute, path: "/status" });
  const vendorsRoute = createRoute({ getParentRoute: () => statisticsRoute, path: "/vendors" });
  const manageRoute = createRoute({ getParentRoute: () => rootRoute, path: "/manage" });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/statistics/status"] }),
    routeTree: rootRoute.addChildren([
      statisticsRoute.addChildren([statusRoute, vendorsRoute]),
      manageRoute,
    ]),
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });
  await router.load();
  store.dispatch(modalOpened("statisticsFilters"));

  await router.navigate({ to: "/statistics/vendors" });
  expect(selectModalOpen(store.getState(), "statisticsFilters")).toBe(true);

  await router.navigate({ to: "/manage" });
  expect(selectModalOpen(store.getState(), "statisticsFilters")).toBe(false);
});

test("closes modals opened while a navigation to another page loads", async () => {
  const store = makeStore();
  const { promise: loaderGate, resolve: openLoaderGate } = Promise.withResolvers<void>();
  const rootRoute = createRootRoute();
  const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const manageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/manage",
    loader: () => loaderGate,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([homeRoute, manageRoute]),
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });
  await router.load();

  const navigation = router.navigate({ to: "/manage" });
  store.dispatch(modalOpened("material"));
  expect(selectModalOpen(store.getState(), "material")).toBe(true);

  openLoaderGate();
  await navigation;
  expect(selectModalOpen(store.getState(), "material")).toBe(false);
});

test("keeps modals open when a navigation redirects back to the page it started on", async () => {
  const store = makeStore();
  const rootRoute = createRootRoute();
  const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const manageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/manage",
    beforeLoad: () => {
      throw redirect({ to: "/" });
    },
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([homeRoute, manageRoute]),
  });

  if (router.isServer) throw new Error("Expected a browser router.");

  setupReduxIntegration({ router, store });
  await router.load();
  store.dispatch(modalOpened("material"));

  await router.navigate({ to: "/manage" });
  expect(router.state.location.pathname).toBe("/");
  expect(selectModalOpen(store.getState(), "material")).toBe(true);
});
