import { createFileRoute, redirect } from "@tanstack/react-router";

import { getCurrentAccount } from "#/shared/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ location }) => {
    if (!(await getCurrentAccount())) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
  },
});
