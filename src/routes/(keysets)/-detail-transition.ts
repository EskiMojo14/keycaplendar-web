import type { AnyRouter } from "@tanstack/react-router";

export function markKeysetTransitionCard(card: Element) {
  for (const previous of document.querySelectorAll("[data-keyset-transition]")) {
    previous.removeAttribute("data-keyset-transition");
  }
  card.setAttribute("data-keyset-transition", "");
}

export function setupKeysetDetailTransitions(router: AnyRouter) {
  if (typeof document === "undefined") return;
  const startViewTransition = router.startViewTransition;

  router.startViewTransition = (update) => {
    const preference = router.shouldViewTransition ?? router.options.defaultViewTransition;
    const from = router.stores.resolvedLocation.get();
    const to = router.latestLocation;
    if (
      preference !== true ||
      !from?.pathname.startsWith("/keysets/") ||
      (to.pathname !== "/search" && to.pathname !== "/search/")
    ) {
      return startViewTransition.call(router, update);
    }

    router.shouldViewTransition = { types: ["keyset-detail"] };
    return startViewTransition.call(router, async () => {
      await update();
      const links = document.querySelectorAll<HTMLAnchorElement>(
        ".keyset-card .card__action[href]",
      );
      const link = [...links].find(
        (candidate) =>
          candidate.origin === window.location.origin && candidate.pathname === from.pathname,
      );
      const card = link?.closest(".keyset-card");
      if (card) markKeysetTransitionCard(card);
    });
  };
}
