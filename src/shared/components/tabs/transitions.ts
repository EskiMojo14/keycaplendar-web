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

/**
 * A navigation that only changes the search params of a routed tab's page, such as switching a
 * view within it, crossfades that tab's panel rather than the whole page.
 */
function getTabSearchTransition(
  fromHref: string | undefined,
  toHref: string,
): TabNavigationTransition | undefined {
  if (!fromHref) return undefined;

  const from = new URL(fromHref, document.baseURI);
  const to = new URL(toHref, document.baseURI);
  if (!matchesTabLocation(from, to) || from.search === to.search) return undefined;

  for (const navigation of document.querySelectorAll<HTMLElement>("nav[data-tabs-panel]")) {
    // The tab's link may carry the old search params, so it's matched by path, not aria-current.
    const links = navigation.querySelectorAll<HTMLAnchorElement>(":scope > .tabs__list > a[href]");
    const isTab = [...links].some((link) =>
      matchesTabLocation(new URL(link.href, document.baseURI), to),
    );
    if (!isTab) continue;

    const panelId = navigation.dataset.tabsPanel;
    const panel = panelId ? document.getElementById(panelId) : null;
    if (panel) return { scope: panel, types: ["tabs-crossfade"] };
  }
  return undefined;
}

const offscreenPartAttribute = "data-tabs-offscreen";

function clearOffscreenParts(scope: HTMLElement) {
  for (const part of scope.querySelectorAll(`[${offscreenPartAttribute}]`)) {
    part.removeAttribute(offscreenPartAttribute);
  }
}

// Horizontal slides never bring off-screen parts into view, so capturing them only adds cost.
function markOffscreenParts(scope: HTMLElement) {
  clearOffscreenParts(scope);
  const bounds = scope.getBoundingClientRect();
  const top = Math.max(bounds.top, 0);
  const bottom = Math.min(bounds.bottom, innerHeight);
  const offscreen = [...scope.querySelectorAll<HTMLElement>("*")].filter((element) => {
    if (getComputedStyle(element).viewTransitionName === "none") return false;
    const rect = element.getBoundingClientRect();
    return rect.bottom <= top || rect.top >= bottom;
  });
  for (const part of offscreen) part.setAttribute(offscreenPartAttribute, "");
}

const scrollShiftProperty = "--_tabs-scroll-shift";

function scrollToTop(scope: HTMLElement) {
  for (let element = scope.parentElement; element; element = element.parentElement) {
    if (element.scrollTop > 0) element.scrollTop = 0;
  }
}

function snapToDevicePixels(length: number) {
  return Math.round(length * devicePixelRatio) / devicePixelRatio;
}

export function setupTabNavigationTransitions(router: AnyRouter) {
  if (typeof document === "undefined") return;
  let navigationPending = false;
  let skipScrollRestoration = false;
  const scrollRestoration = router.options.scrollRestoration;
  // Tab changes always open the next tab at the top, before its snapshot is captured.
  router.options.scrollRestoration = (options) => {
    if (skipScrollRestoration) {
      skipScrollRestoration = false;
      return false;
    }
    return typeof scrollRestoration === "function"
      ? scrollRestoration(options)
      : Boolean(scrollRestoration);
  };
  router.subscribe("onBeforeNavigate", () => {
    navigationPending = true;
    skipScrollRestoration = false;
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
  let activeTransition: ViewTransition | undefined;

  // Adapt the router's commit callback, after loaders are ready, rather than intercepting clicks.
  router.startViewTransition = (update) => {
    const preference = router.shouldViewTransition ?? router.options.defaultViewTransition;
    if (preference !== true) return startGlobalTransition.call(router, update);
    const from = router.stores.resolvedLocation.get();
    const searchTransition = getTabSearchTransition(from?.href, router.latestLocation.href);
    if (searchTransition) {
      router.shouldViewTransition = undefined;
      const { scope, types } = searchTransition;
      // A fade doesn't move anything, so it runs with reduced motion too.
      if (!scope.startViewTransition) return Promise.resolve(update());
      const viewTransition = scope.startViewTransition({ types, update });
      void viewTransition.ready.catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Tab panel view transition could not start.", error);
        }
      });
      return viewTransition.updateCallbackDone;
    }
    const transition = getTabNavigationTransition(from?.href, router.latestLocation.href);
    if (!transition) return startGlobalTransition.call(router, update);

    router.shouldViewTransition = undefined;
    const { scope, types } = transition;
    skipScrollRestoration = true;
    if (!scope.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return Promise.resolve(update()).then(() => {
        scrollToTop(scope);
      });
    }

    const horizontal = !types.includes("tabs-vertical");
    const viewTransition = scope.startViewTransition({
      types,
      update: async () => {
        // Shorter results can clamp the scroll during the update, so measure before it.
        const capturedTop = scope.getBoundingClientRect().top;
        await update();
        scrollToTop(scope);
        // Snapshots are positioned against the scope, so keep old ones where they were captured.
        const shift = snapToDevicePixels(capturedTop - scope.getBoundingClientRect().top);
        scope.style.setProperty(scrollShiftProperty, `${shift}px`);
        if (horizontal) markOffscreenParts(scope);
      },
    });
    activeTransition = viewTransition;
    if (horizontal) markOffscreenParts(scope);
    const clear = () => {
      if (activeTransition !== viewTransition) return;
      clearOffscreenParts(scope);
      scope.style.removeProperty(scrollShiftProperty);
    };
    void viewTransition.finished.then(clear, clear);
    void viewTransition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Navigation tab view transition could not start.", error);
      }
    });
    return viewTransition.updateCallbackDone;
  };
}
