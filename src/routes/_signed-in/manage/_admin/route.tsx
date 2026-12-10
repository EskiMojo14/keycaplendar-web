import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { ensureRole } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/_signed-in/manage/_admin")({
  staticData: {
    appBar: {
      navigation: <ManageBack />,
    },
  },
  beforeLoad: ({ context: { account } }) => {
    ensureRole(account, "admin");
  },
});
