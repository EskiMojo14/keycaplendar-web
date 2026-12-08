import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { TabPanels } from "#/shared/components/tabs";

import { AdminTabs } from "./-components/tabs";
import * as copy from "./-copy";

const panelId = "admin-tab-content";

export const Route = createFileRoute("/admin")({
  beforeLoad: ({ context: { account }, location }) => {
    if (!account) {
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
    if (!account.roles.includes("admin")) {
      throw redirect({ to: "/{-$tab}", params: { tab: undefined } });
    }
    return { account };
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
