import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_admin")({
  beforeLoad: ({ context: { account }, location }) => {
    if (!account) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
    if (!account.roles.includes("admin")) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
    return { account };
  },
  component: Outlet,
});
