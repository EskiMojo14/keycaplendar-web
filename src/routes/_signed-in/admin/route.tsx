import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { TabPanels } from "#/shared/components/tabs";
import { getCurrentAccount } from "#/shared/lib/auth";

import * as copy from "./-copy";
import { AdminTabs } from "./-tabs";

const panelId = "admin-tab-content";

export const Route = createFileRoute("/_signed-in/admin")({
  beforeLoad: async () => {
    const account = await getCurrentAccount();
    if (!account?.roles.includes("admin")) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
  },
  component: AdminLayout,
  staticData: {
    appBar: {
      title: copy.title,
      tabs: <AdminTabs panelId={panelId} />,
    },
  },
});

// oxlint-disable-next-line react/only-export-components
function AdminLayout() {
  return (
    <TabPanels id={panelId}>
      <Outlet />
    </TabPanels>
  );
}
