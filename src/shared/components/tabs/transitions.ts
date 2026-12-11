import type { AnyRouter } from "@tanstack/react-router";

import { revealTab } from "./scroll";

interface TabNavigationTransition {
  scope: HTMLElement;
  types: Array<string>;
}

function matchesTabLocation(destination: URL, location: URL) {
  return destination.origin === location.origin && destination.pathname === location.pathname;
}

function getTabNavigationTransition(
  fromHref: string | undefined,
  toHref: string,
): TabNavigationTransition | undefined {
  if (!fromHref) return undefined;

  const from = new URL(fromHref, document.baseURI);
  const to = new URL(toHref, document.baseURI);
  if (matchesTabLocation(from, to)) return undefined;

  for (const navigation of document.querySelectorAll<HTMLElement>("nav[data-tabs-panel]")) {
    const links = [
      ...navigation.querySelectorAll<HTMLAnchorElement>(
        ":scope > .tabs__list > a[href]:not([aria-disabled='true'])",
      ),
    ];
    const hrefs = links.map((link) => {
      const destinations = [link.href];
      if (link.dataset.tabsAlias) destinations.push(link.dataset.tabsAlias);
      return destinations.map((destination) => new URL(destination, document.baseURI));
    });
    const previousIndex = hrefs.findIndex((destinations) =>
      destinations.some((destination) => matchesTabLocation(destination, from)),
    );
    const nextIndex = hrefs.findIndex((destinations) =>
      destinations.some((destination) => matchesTabLocation(destination, to)),
    );
    if (previousIndex < 0 || nextIndex < 0 || previousIndex === nextIndex) continue;

    const panelId = navigation.dataset.tabsPanel;
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) {
      console.error(`Navigation tab panel "${panelId}" was not found.`);
      return undefined;
    }

    const types = ["tabs-navigation", nextIndex > previousIndex ? "tabs-forward" : "tabs-backward"];
    if (getComputedStyle(navigation).direction === "rtl") types.push("tabs-rtl");
    if (links[nextIndex]?.parentElement?.dataset.orientation === "vertical") {
      types.push("tabs-vertical");
    }
    return { scope: panel, types };
  }
  return undefined;
}

export function setupTabNavigationTransitions(router: AnyRouter) {
  if (typeof document === "undefined") return;
  let navigationPending = false;
  router.subscribe("onBeforeNavigate", () => {
    navigationPending = true;
  });
  router.subscribe("onRendered", () => {
    if (!navigationPending) return;
    navigationPending = false;
    // Restoration can overwrite the reveal, including when a pending navigation is cancelled.
    for (const current of document.querySelectorAll<HTMLElement>(
      'nav[data-tabs-panel] > .tabs__list > [aria-current="page"]',
    )) {
      if (current.parentElement) revealTab(current.parentElement, current);
    }
  });
  const startGlobalTransition = router.startViewTransition;

  // Adapt the router's commit callback, after loaders are ready, rather than intercepting clicks.
  router.startViewTransition = (update) => {
    const preference = router.shouldViewTransition ?? router.options.defaultViewTransition;
    if (preference !== true) return startGlobalTransition.call(router, update);
    const from = router.stores.resolvedLocation.get();
    const transition = getTabNavigationTransition(from?.href, router.latestLocation.href);
    if (!transition) return startGlobalTransition.call(router, update);

    router.shouldViewTransition = undefined;
    const { scope, types } = transition;
    if (!scope.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return update();
    }

    const viewTransition = scope.startViewTransition({ types, update });
    void viewTransition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Navigation tab view transition could not start.", error);
      }
    });
    return viewTransition.updateCallbackDone;
  };
}
