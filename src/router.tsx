import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import { setupTabNavigationTransitions } from "#/shared/components/tabs/transitions";
import { makeQueryClient } from "#/shared/lib/query";

import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const queryClient = makeQueryClient();

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultViewTransition: true,
    defaultErrorComponent: routeTree.options.errorComponent || undefined,
    defaultOnCatch: (error) => console.error("Route error:", error),
    defaultPendingComponent: routeTree.options.pendingComponent,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });
  setupTabNavigationTransitions(router);

  if (typeof document !== "undefined") {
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
