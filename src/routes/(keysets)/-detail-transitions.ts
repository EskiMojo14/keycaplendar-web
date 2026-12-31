import type { AnyRouter } from "@tanstack/react-router";
import { flushSync } from "react-dom";

import type { AppStore } from "#/shared/store";
import {
  keysetDetailTransitionSourceChanged,
  type KeysetDetailTransitionSource,
} from "#/shared/store/ui";

import { keysetTransitionName } from "./-keyset-transition-name";

declare module "@tanstack/react-router" {
  interface HistoryState {
    keysetDetailOrigin?: KeysetDetailTransitionSource;
  }
}

const matchAttribute = "data-keyset-detail-match";
const detailPathPattern = /^\/keysets\/([^/]+)/;

export function detailKeysetId(pathname: string | undefined) {
  const id = pathname?.match(detailPathPattern)?.[1];
  if (id === undefined) return undefined;
  try {
    return decodeURIComponent(id);
  } catch {
    return undefined;
  }
}

// Piece names append one word to the keyset's name, so the keyset is everything before it.
function pieceKeysetName(pieceName: string) {
  return pieceName.slice(0, pieceName.lastIndexOf("-"));
}

// Naming only the destination's pieces avoids capturing every card in the results.
function markDetailMatches(keysetNames: ReadonlySet<string>) {
  for (const element of document.querySelectorAll(`[${matchAttribute}]`)) {
    element.removeAttribute(matchAttribute);
  }
  if (!keysetNames.size) return;
  for (const element of document.querySelectorAll<HTMLElement>(
    ":is(.keyset-card, .keyset-list-item, .recent-keysets) [style*='--keyset-detail-transition']",
  )) {
    const name = element.style.getPropertyValue("--keyset-detail-transition");
    if (keysetNames.has(pieceKeysetName(name))) {
      element.setAttribute(matchAttribute, "");
    }
  }
}

export function setupKeysetDetailTransitions(router: AnyRouter, store: AppStore) {
  if (typeof document === "undefined") return;
  const startViewTransition = router.startViewTransition;

  router.startViewTransition = (update) => {
    const from = router.stores.resolvedLocation.get();
    const to = router.latestLocation;
    const entering = to.state.keysetDetailOrigin;
    const leaving = from?.state.keysetDetailOrigin;
    const { __TSR_key: fromLocationKey } = from?.state ?? {};
    const { __TSR_key: toLocationKey } = to.state;
    let source: KeysetDetailTransitionSource | null = null;
    if (entering?.locationKey && entering.locationKey === fromLocationKey) {
      source = entering;
    } else if (leaving?.locationKey && leaving.locationKey === toLocationKey) {
      source = leaving;
    }

    // Both the departing grid and a grid remounted by Back need this before capture.
    if (store.getState().ui.keysetDetailTransitionSource !== source) {
      flushSync(() => store.dispatch(keysetDetailTransitionSourceChanged(source)));
    }
    const keysetNames = new Set(
      [detailKeysetId(from?.pathname), detailKeysetId(to.pathname)].flatMap((id) =>
        id === undefined ? [] : [keysetTransitionName(id)],
      ),
    );
    markDetailMatches(keysetNames);
    return startViewTransition.call(router, async () => {
      await update();
      markDetailMatches(keysetNames);
    });
  };
}
