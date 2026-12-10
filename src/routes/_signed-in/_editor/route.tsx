import { createFileRoute } from "@tanstack/react-router";

import { ensureRole, editorRoles } from "#/shared/lib/auth/account";

export const Route = createFileRoute("/_signed-in/_editor")({
  beforeLoad: ({ context: { account } }) => {
    ensureRole(account, editorRoles);
    return { account };
  },
  staticData: { fab: null },
});
