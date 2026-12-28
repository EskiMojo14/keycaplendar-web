import type { ReactNode } from "react";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { NavigationRailLayout } from "#/shared/components/navigation-rail";
import { createRouteContextWrapper } from "#test/browser/route-context";

import { Pane, PaneFallback } from "./pane";

const error = (
  <PaneFallback>
    <h1>Something went wrong</h1>
  </PaneFallback>
);

function layout(children: ReactNode) {
  return (
    <NavigationRailLayout pane navigation={<nav aria-label="Primary" />}>
      {children}
    </NavigationRailLayout>
  );
}

test("a fallback has one main region and one footer, inside or in place of a pane", async () => {
  const { Wrapper } = await createRouteContextWrapper();
  const result = await page.render(layout(error), { wrapper: Wrapper });
  const heading = page.getByRole("main").getByRole("heading", { name: "Something went wrong" });
  await expect.element(heading).toBeVisible();
  await expect.element(page.getByRole("contentinfo")).toBeInTheDocument();

  await result.rerender(layout(<Pane>{error}</Pane>));
  await expect.element(heading).toBeVisible();
  await expect.element(page.getByRole("contentinfo")).toBeInTheDocument();
});
