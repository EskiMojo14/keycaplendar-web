import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { DetailBack } from ".";

function Explore() {
  return <h1>Explore</h1>;
}

function BackDemo() {
  const [router] = useState(() => {
    const root = createRootRoute({ component: Outlet });
    const explore = createRoute({
      getParentRoute: () => root,
      path: "/",
      component: Explore,
    });
    const detail = createRoute({
      getParentRoute: () => root,
      path: "/keysets/$id",
      component: DetailBack,
    });
    return createRouter({
      routeTree: root.addChildren([explore, detail]),
      history: createMemoryHistory({ initialEntries: ["/keysets/example"] }),
    });
  });
  return <RouterProvider router={router} />;
}

const meta = preview.meta({
  title: "Features/Keyset/Detail Back",
  component: DetailBack,
});

export const WithoutHistory = meta.story({
  render: () => <BackDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Go back" }));
    await expect(canvas.getByRole("heading", { name: "Explore" })).toBeVisible();
  },
});
