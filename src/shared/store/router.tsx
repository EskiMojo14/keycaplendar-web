import type { AnyRouter } from "@tanstack/react-router";
import { Provider } from "react-redux";

import type { SnackbarMessage } from "#/shared/lib/snackbar";
import { selectSerializeableSnackbars } from "#/shared/lib/snackbar";

import type { AppStore } from ".";
import { hydrated } from "./actions";

export interface Options<TRouter extends AnyRouter> {
  router: TRouter;
  store: AppStore;
}

export interface DehydratedReduxOpts {
  state: {
    snackbars: Array<SnackbarMessage>;
  };
}
export function setupReduxIntegration<TRouter extends AnyRouter>({
  router,
  store,
}: Options<TRouter>) {
  const OriginalWrap = router.options.Wrap;

  router.options.Wrap = ({ children }) => {
    const content = <Provider store={store}>{children}</Provider>;
    // Devtools injects source attributes into dynamic wrappers, which Fragment cannot accept.
    return OriginalWrap ? <OriginalWrap>{content}</OriginalWrap> : content;
  };

  if (router.isServer) {
    const originalDehydrate = router.options.dehydrate;
    router.options.dehydrate = async (): Promise<{ redux: DehydratedReduxOpts }> => {
      const originalDehydrated = originalDehydrate ? await originalDehydrate() : {};
      const state = store.getState();
      return {
        ...originalDehydrated,
        redux: {
          state: {
            snackbars: selectSerializeableSnackbars(state),
          },
        } satisfies DehydratedReduxOpts,
      };
    };

    return;
  }

  const originalHydrate = router.options.hydrate;
  router.options.hydrate = async (dehydrated) => {
    if (originalHydrate) {
      await originalHydrate(dehydrated);
    }

    // SAFETY: This integration's dehydrate hook writes `redux` with this payload type.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const opts = dehydrated.redux as DehydratedReduxOpts;

    if (opts) {
      store.dispatch(hydrated(opts));
    }
  };
}
