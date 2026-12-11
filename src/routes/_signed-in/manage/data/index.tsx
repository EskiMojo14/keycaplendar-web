import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in/manage/data/")({
  beforeLoad: () => {
    throw redirect({ to: "/manage/data/profiles", replace: true });
  },
});
