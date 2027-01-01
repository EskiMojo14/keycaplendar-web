import type { ReactNode } from "react";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Fab } from "#/shared/components/buttons/fab";
import { NavigationRail, NavigationRailLayout } from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { createRouteContextWrapper } from "#test/browser/route-context";

import { Pane, PaneFallback } from "./pane";

const error = (
  <PaneFallback>
    <h1>Something went wrong</h1>
  </PaneFallback>
);

const top = (element: Element) => element.getBoundingClientRect().top;
const bottom = (element: Element) => element.getBoundingClientRect().bottom;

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

test("space for a floating FAB comes before the footer, not after it", async () => {
  await page.viewport(390, 700);
  const { Wrapper } = await createRouteContextWrapper();
  await page.render(
    <NavigationRailLayout
      pane
      navigation={
        <NavigationRail
          aria-label="Primary"
          fab={<Fab tooltip="New collection" icon={<MdSymbol>add</MdSymbol>} />}
        />
      }
    >
      <Pane>
        <p>Last collection</p>
      </Pane>
    </NavigationRailLayout>,
    { wrapper: Wrapper },
  );
  const footer = page.getByRole("contentinfo").element();
  const fab = page.getByRole("button", { name: "New collection" }).element();
  const navigation = page.getByRole("navigation", { name: "Primary" }).element();

  await expect
    .poll(() => top(footer) - bottom(page.getByText("Last collection").element()))
    .toBeGreaterThan(fab.getBoundingClientRect().height);
  footer.scrollIntoView({ block: "end" });
  await expect.poll(() => Math.abs(bottom(footer) - top(navigation))).toBeLessThan(1);
});
