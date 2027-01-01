import { hashKey, replaceEqualDeep } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { rootRouteId } from "@tanstack/react-router";
import type { AnyRouter } from "@tanstack/react-router";

import { getCurrentAccount } from "#/shared/lib/auth";
import { isSameAccount } from "#/shared/lib/auth/account";
import type { Account } from "#/shared/lib/auth/account";
import { getPreferences } from "#/shared/lib/preferences";

interface RootRefreshOptions {
  router: AnyRouter;
  queryClient: QueryClient;
}

/**
 * The root route reads the account and preferences with `queryWithBackgroundRefresh`, so a stale
 * copy stays in route context and loader data while it refreshes. Rerun the route lifecycle when
 * a background refresh returns something different, so guards and the theme catch up without
 * waiting for the next navigation.
 */
export function setupRootRefresh({ router, queryClient }: RootRefreshOptions) {
  if (router.isServer) return;
  const accountKey = getCurrentAccount().queryKey;
  const accountHash = hashKey(accountKey);
  const preferencesPrefix = getPreferences().queryKey[0];
  // A refresh that arrives during a navigation waits for it to resolve.
  let phase: "settled" | "refresh-waiting" = "settled";

  function applyRefreshes() {
    const root = router.state.matches.find((match) => match.routeId === rootRouteId);
    if (!root) return;

    const shownAccount = (root.context as { account?: Account | null }).account ?? null;
    const cachedAccount = queryClient.getQueryData(accountKey);
    const cachedPreferences = queryClient.getQueryData(
      getPreferences(shownAccount?.id ?? null).queryKey,
    );
    // A removed query is not a refresh: whoever removed it also invalidates the router.
    const accountChanged =
      cachedAccount !== undefined && !isSameAccount(shownAccount, cachedAccount);
    // Compare by value: hydrated loader data and the hydrated cache are separate objects.
    const preferencesChanged =
      cachedPreferences !== undefined &&
      replaceEqualDeep(root.loaderData?.preferences, cachedPreferences) !==
        root.loaderData?.preferences;
    if (!accountChanged && !preferencesChanged) return;

    router.invalidate().catch((error: unknown) => {
      console.error("Could not apply the refreshed account or preferences.", error);
    });
  }

  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || event.action.manual) return;
    const { queryHash, queryKey } = event.query;
    if (queryHash !== accountHash && queryKey[0] !== preferencesPrefix) return;
    // The loading navigation already read the stale copy, so check again once it resolves.
    if (router.state.isLoading) {
      phase = "refresh-waiting";
      return;
    }
    applyRefreshes();
  });

  router.subscribe("onResolved", () => {
    if (phase === "settled") return;
    phase = "settled";
    applyRefreshes();
  });
}
