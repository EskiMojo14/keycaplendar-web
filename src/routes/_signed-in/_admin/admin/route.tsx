import { createFileRoute, Outlet } from "@tanstack/react-router";

import { TabPanels } from "#/shared/components/tabs";

import { AdminTabs } from "./-components/tabs";
import * as copy from "./-copy";

const panelId = "admin-tab-content";

export const Route = createFileRoute("/_signed-in/_admin/admin")({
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
