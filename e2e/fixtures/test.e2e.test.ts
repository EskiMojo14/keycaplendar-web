import type { Page } from "@playwright/test";

import { expect, test } from "./test";

// Throttling delays hydration past the load event, which full parallel runs also do.
async function throttleCpu(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 20 });
}

// Read the attribute once, rather than with a retrying assertion, to check that
// navigation itself waited.
async function isHydrated(page: Page) {
  return (await page.locator("html").getAttribute("data-hydrated")) !== null;
}

test("navigation waits for the application to hydrate", async ({ page, context }) => {
  // Each throttled navigation can take over 10 seconds on CI.
  test.slow();
  await throttleCpu(page);
  await page.goto("/");
  expect(await isHydrated(page)).toBe(true);
  await page.reload();
  expect(await isHydrated(page)).toBe(true);

  const otherPage = await context.newPage();
  await throttleCpu(otherPage);
  await otherPage.goto("/");
  expect(await isHydrated(otherPage)).toBe(true);
});

test.describe("without waiting for hydration", () => {
  test.use({ waitForHydration: false });

  test("navigation returns after the load event", async ({ page }) => {
    await throttleCpu(page);
    await page.goto("/");
    expect(await isHydrated(page)).toBe(false);
  });
});
