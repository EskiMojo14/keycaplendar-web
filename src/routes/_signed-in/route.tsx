import { createFileRoute } from "@tanstack/react-router";

import { ensureSignedIn } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: ({ context: { account }, location }) => {
    ensureSignedIn(account, location.href);
    return { account };
  },
});
