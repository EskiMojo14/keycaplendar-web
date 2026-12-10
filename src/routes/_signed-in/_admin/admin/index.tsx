import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in/_admin/admin/")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/users" });
  },
});
