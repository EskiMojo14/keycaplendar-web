import { createMemoryHistory, RouterProvider, type RootRouteOptions } from "@tanstack/react-router";
import { Fragment } from "react";
import { expect, onTestFinished, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { getRouter } from "./router";

test("a failed OAuth callback lets the user retry with GitHub", async () => {
  const router = getRouter();
  const rootOptions: typeof router.routeTree.options & Pick<RootRouteOptions, "shellComponent"> =
    router.routeTree.options;
  const shellComponent = rootOptions.shellComponent;
  const beforeLoad = rootOptions.beforeLoad;
  rootOptions.shellComponent = Fragment;
  // The browser test server does not host Start server functions.
  rootOptions.beforeLoad = async () => ({ signedIn: false });
  onTestFinished(() => {
    rootOptions.shellComponent = shellComponent;
    rootOptions.beforeLoad = beforeLoad;
  });
  router.update({
    ...router.options,
    history: createMemoryHistory({ initialEntries: ["/sign-in?error=callback"] }),
    scrollRestoration: false,
  });

  await page.render(<RouterProvider router={router} />);
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Sign-in failed. Please try again.");
  await expect
    .element(page.getByRole("button", { name: "Sign in with Google" }))
    .not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();
});
