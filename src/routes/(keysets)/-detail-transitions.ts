import type { AnyRouter } from "@tanstack/react-router";
import { flushSync } from "react-dom";

import type { AppStore } from "#/shared/store";
import {
  keysetDetailTransitionSourceChanged,
  type KeysetDetailTransitionSource,
} from "#/shared/store/ui";

declare module "@tanstack/react-router" {
  interface HistoryState {
    keysetDetailOrigin?: KeysetDetailTransitionSource;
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
    return startViewTransition.call(router, update);
  };
}
