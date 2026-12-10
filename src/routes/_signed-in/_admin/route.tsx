import { createFileRoute, Outlet } from "@tanstack/react-router";

import { ensureRole } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/_signed-in/_admin")({
  beforeLoad: ({ context: { account } }) => {
    ensureRole(account, new Set(["admin"]));
  },
  component: Outlet,
});
