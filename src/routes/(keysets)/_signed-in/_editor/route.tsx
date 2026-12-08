import { createFileRoute, redirect } from "@tanstack/react-router";

import { canEditKeysets } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/(keysets)/_signed-in/_editor")({
  beforeLoad: ({ context: { account } }) => {
    if (!canEditKeysets(account)) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
    return { account };
  },
  staticData: { fab: null },
});
