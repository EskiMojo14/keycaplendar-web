import { createFileRoute } from "@tanstack/react-router";

import { ensureRole, editorRoles } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/_signed-in/manage")({
  beforeLoad: ({ context: { account } }) => {
    ensureRole(account, editorRoles);
  },
  staticData: { fab: null },
});
