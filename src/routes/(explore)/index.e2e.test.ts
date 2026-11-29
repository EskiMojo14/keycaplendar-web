import { expect, test } from "@playwright/test";

const liveViewUrl = /\/live$/;

test("the explore page opens the Live view", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Keycaplendar");
  await expect(page.getByRole("link", { name: "Explore" })).toBeVisible();
  await page.getByRole("link", { name: "Live" }).click();
  await expect(page).toHaveURL(liveViewUrl);
});
