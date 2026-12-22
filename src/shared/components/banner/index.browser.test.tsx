import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { bannerRemoved, showBanner } from "#/shared/lib/banner";

import { BannerHost } from ".";

test("returns focus to where it came from when a banner is dismissed", async () => {
  const { store } = await page.renderWithProviders(
    <>
      <button type="button">Before</button>
      <BannerHost />
    </>,
    { preferences: { sound: false } },
  );
  store.dispatch(
    showBanner({ message: "Profile reset", actions: [{ label: "Dismiss" }, { label: "Edit" }] }),
  );
  const before = page.getByRole("button", { name: "Before" });
  await expect.element(page.getByText("Profile reset")).toBeVisible();

  await before.click();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Dismiss" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");

  await expect.element(page.getByText("Profile reset")).not.toBeInTheDocument();
  await expect.element(before).toHaveFocus();
});

test("shows the next banner when its owner removes the current one", async () => {
  const { store } = await page.renderWithProviders(<BannerHost />, {
    preferences: { sound: false },
  });
  const first = store.dispatch(showBanner("Saved sets unavailable"));
  store.dispatch(showBanner("Read-only on Saturday"));

  await expect.element(page.getByText("Saved sets unavailable")).toBeVisible();
  await expect.element(page.getByText("Read-only on Saturday")).not.toBeInTheDocument();
  store.dispatch(bannerRemoved(first));

  await expect.element(page.getByText("Saved sets unavailable")).not.toBeInTheDocument();
  await expect.element(page.getByText("Read-only on Saturday")).toBeVisible();
});
