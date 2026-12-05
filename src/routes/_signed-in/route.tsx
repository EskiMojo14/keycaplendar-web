import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: ({ context, location }) => {
    if (!context.account) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
  },
});
