import type { QueryClient } from "@tanstack/react-query";
import { createRouter as createTanStackRouter, stringifySearchWith } from "@tanstack/react-router";
import type { RouterHistory } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import { setupKeysetDetailTransitions } from "#/routes/(keysets)/-detail-transitions";
import { setupRootRefresh } from "#/routes/-root-refresh";
import { manageTransitionType } from "#/routes/_signed-in/manage/-transitions";
import { reviewTransitionTypes } from "#/routes/_signed-in/manage/review/-transitions";
import { updateTransitionType } from "#/routes/updates/-transitions";
import { mainSelector } from "#/shared/components/navigation-rail/main-selector";
import { paneSelector } from "#/shared/components/pane";
import { setupTabNavigationTransitions } from "#/shared/components/tabs/transitions";
import { makeQueryClient } from "#/shared/lib/query";
import { consumeSnackbarFlash } from "#/shared/lib/snackbar/flash";
import { createClient } from "#/shared/lib/supabase";
import { holdCssTransitions } from "#/shared/lib/view-transitions";
import { makeStore } from "#/shared/store";
import type { AppStore } from "#/shared/store";
import { setupReduxIntegration } from "#/shared/store/router";

import { routeTree } from "./routeTree.gen";

interface RouterDependencies {
  queryClient?: QueryClient;
  store?: AppStore;
  history?: RouterHistory;
}

const keysetDetailPath = /^\/keysets\/[^/]+(?:\/[^/]+)?\/?$/;

function stringifySearchValue(value: unknown): string {
  const serialized = JSON.stringify(value, (_key, nestedValue) =>
    nestedValue instanceof Set ? [...nestedValue] : nestedValue,
  );
  if (serialized === undefined) throw new TypeError("Search parameters must be JSON serializable.");
  return serialized;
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
    stringifySearch: stringifySearchWith(stringifySearchValue, JSON.parse),
    scrollRestoration: true,
    scrollToTopSelectors: [
      () =>
        keysetDetailPath.test(window.location.pathname)
          ? document.querySelector(".navigation-rail-layout__content")
          : null,
      // The router otherwise carries a carousel's position over to the next keyset's. Each selector
      // only finds one element, so the sales images and the other images have their own.
      ".keyset-detail__images--sales .carousel__viewport",
      ".keyset-detail__images:not(.keyset-detail__images--sales) .carousel__viewport",
      paneSelector,
    ],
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
  setupKeysetDetailTransitions(router, store);
  setupRootRefresh({ router, queryClient });

  if (typeof document !== "undefined") {
    const startViewTransition = router.startViewTransition;
    router.startViewTransition = (update) => {
      const from = router.stores.resolvedLocation.get();
      if (from && from.href === router.latestLocation.href) {
        router.shouldViewTransition = undefined;
        return update();
      }
      const preference = router.shouldViewTransition ?? router.options.defaultViewTransition;
      if (from && preference === true) {
        const to = router.latestLocation.pathname;
        const types = [
          manageTransitionType(from.pathname, to),
          updateTransitionType(from.pathname, to),
          ...reviewTransitionTypes(from.pathname, to),
        ].filter((type) => type !== undefined);
        if (types.length) router.shouldViewTransition = { types };
      }
      // Rendering only pauses when a view transition starts; otherwise running transitions stay live.
      const viewTransition =
        (router.shouldViewTransition ?? router.options.defaultViewTransition) &&
        typeof document.startViewTransition === "function";
      return viewTransition
        ? holdCssTransitions(() => startViewTransition(update))
        : startViewTransition(update);
    };

    router.subscribe("onResolved", ({ fromLocation, toLocation, pathChanged }) => {
      if (!fromLocation || !pathChanged) return;

      const returningToSearch =
        keysetDetailPath.test(fromLocation.pathname) && toLocation.pathname === "/search";
      const main = document.querySelector<HTMLElement>(mainSelector);
      const preferredTargets = [...document.querySelectorAll<HTMLElement>("[data-route-focus]")];
      const headings = [...(main ?? document).querySelectorAll<HTMLElement>("h1")];
      const target = returningToSearch
        ? main
        : (preferredTargets.find(
            (element) => element.checkVisibility() && !element.matches(":disabled"),
          ) ??
          headings.find((heading) => heading.checkVisibility()) ??
          main);
      if (!target) return;

      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({
        preventScroll: true,
        // Someone who tabs to the main region needs its focus ring, but not after navigating.
        ...(target === main && { focusVisible: false }),
      });
    });
  }

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
