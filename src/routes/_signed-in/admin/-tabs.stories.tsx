import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { AdminTabs } from "./-tabs";

function AdminTabsStoryLayout() {
  return <AdminTabs panelId="admin-tab-content" />;
}

function AdminTabsDemo() {
  const [router] = useState(() => {
    const root = createRootRoute({ component: AdminTabsStoryLayout });
    const users = createRoute({ getParentRoute: () => root, path: "/admin/users" });
    return createRouter({
      routeTree: root.addChildren([users]),
      history: createMemoryHistory({ initialEntries: ["/admin/users"] }),
    });
  });

  return <RouterProvider router={router} />;
}

const meta = preview.meta({
  title: "Features/Admin/Tabs",
  component: AdminTabsDemo,
  parameters: { controls: { disable: true } },
});

export const Users = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Users" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  },
});
