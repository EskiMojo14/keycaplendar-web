import type { QueryClient } from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import type { RouterHistory } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import { setupTabNavigationTransitions } from "#/shared/components/tabs/transitions";
import { makeQueryClient } from "#/shared/lib/query";
import { consumeSnackbarFlash } from "#/shared/lib/snackbar/flash";
import { createClient } from "#/shared/lib/supabase";
import { makeStore } from "#/shared/store";
import type { AppStore } from "#/shared/store";
import { setupReduxIntegration } from "#/shared/store/router";

import { routeTree } from "./routeTree.gen";

interface RouterDependencies {
  queryClient?: QueryClient;
  store?: AppStore;
  history?: RouterHistory;
}

export function getRouter({
  queryClient = makeQueryClient(),
  store = makeStore(),
  history,
}: RouterDependencies = {}) {
  const supabase = createClient();

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient, store, supabase },
    history,
    scrollRestoration: true,
    defaultViewTransition: true,
    defaultErrorComponent: routeTree.options.errorComponent || undefined,
    defaultOnCatch: (error) => console.error("Route error:", error),
    defaultPendingComponent: routeTree.options.pendingComponent,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });
  if (router.isServer) {
    const originalDehydrate = router.options.dehydrate;
    router.options.dehydrate = async () => {
      const dehydrated = originalDehydrate ? await originalDehydrate() : {};
      consumeSnackbarFlash(store);
      return dehydrated;
    };
  }
  setupReduxIntegration({ router, store });
  setupTabNavigationTransitions(router);

  if (typeof document !== "undefined") {
    const startViewTransition = router.startViewTransition;
    router.startViewTransition = (update) => {
      const from = router.stores.resolvedLocation.get();
      if (from && from.href === router.latestLocation.href) {
        router.shouldViewTransition = undefined;
        return update();
      }
      return startViewTransition(update);
    };

    router.subscribe("onResolved", ({ fromLocation, pathChanged }) => {
      if (!fromLocation || !pathChanged) return;

      const headings = [...document.querySelectorAll<HTMLElement>("h1")];
      const target =
        headings.find((heading) => heading.checkVisibility()) ??
        document.querySelector<HTMLElement>("main");
      if (!target) return;

      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
