import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in/_admin")({
  beforeLoad: ({ context: { account } }) => {
    if (!account.roles.includes("admin")) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
  },
  component: Outlet,
});
