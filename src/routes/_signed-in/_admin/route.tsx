import { createFileRoute, redirect } from "@tanstack/react-router";

import { getCurrentAccount } from "#/shared/lib/auth";

export const Route = createFileRoute("/_signed-in/_admin")({
  beforeLoad: async () => {
    const account = await getCurrentAccount();
    if (!account?.roles.includes("admin")) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
  },
});
