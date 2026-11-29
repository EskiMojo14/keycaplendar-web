import { createFileRoute, redirect } from "@tanstack/react-router";

import { isSignedIn } from "#/shared/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async () => {
    if (!(await isSignedIn())) {
      throw redirect({ to: "/sign-in" });
    }
  },
});
