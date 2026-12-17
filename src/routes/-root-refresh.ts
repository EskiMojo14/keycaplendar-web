import { hashKey } from "@tanstack/react-query";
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

  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || event.action.manual) return;
    // A navigation awaits its own reads and will apply them when it settles.
    if (router.state.isLoading) return;
    const root = router.state.matches.find((match) => match.routeId === rootRouteId);
    if (!root) return;

    const shownAccount = (root.context as { account?: Account | null }).account ?? null;
    let changed = false;
    if (event.query.queryHash === accountHash) {
      const refreshedAccount = queryClient.getQueryData(accountKey) ?? null;
      changed = !isSameAccount(shownAccount, refreshedAccount);
    } else {
      const preferencesKey = getPreferences(shownAccount?.id ?? null).queryKey;
      // Structural sharing keeps the cached reference when refreshed preferences are equal.
      changed =
        event.query.queryHash === hashKey(preferencesKey) && event.action.data !== root.loaderData;
    }
    if (!changed) return;

    router.invalidate().catch((error: unknown) => {
      console.error("Could not apply the refreshed account or preferences.", error);
    });
  });
}
