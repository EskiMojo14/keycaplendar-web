import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/(keysets)/_signed-in")({
  beforeLoad: ({ context: { account }, location }) => {
    if (!account) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
    return { account };
  },
});
