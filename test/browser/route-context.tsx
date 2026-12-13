import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { Account } from "#/shared/lib/auth/account";

interface TestRouteContext {
  account: Account | null;
}

interface RouteContextWrapperProps {
  children: ReactNode;
}

export async function createRouteContextWrapper(account: Account | null = null) {
  const rootRoute = createRootRouteWithContext<TestRouteContext>()({});
  const history = createMemoryHistory();
  const router = createRouter({ routeTree: rootRoute, history, context: { account } });
  await router.load();

  function Wrapper({ children }: RouteContextWrapperProps) {
    return <RouterContextProvider router={router}>{children}</RouterContextProvider>;
  }

  return { Wrapper, history };
}
