import { useState } from "react";
import { expect, onTestFinished, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SavedSetButtons } from "#/routes/(keysets)/keysets/-components/detail-actions";
import { PreferencesAction } from "#/shared/components/prefs/dialog";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";
import { katLich } from "#test/common/fixtures/keysets";

import { KeysetDetail } from ".";

import "./index.css";

function SavedSetsExample() {
  const [selected, setSelected] = useState<Array<UserKeysetCategory>>([]);
  return (
    <KeysetDetail
      keyset={{ ...katLich, thumbnail: "", seed_color: null }}
      actions={
        <SavedSetButtons
          keysetId={katLich.id}
          selected={selected}
          seedColor={katLich.seed_color}
          onToggle={({ category, selected: wasSelected }) =>
            setSelected((previous) =>
              wasSelected ? previous.filter((item) => item !== category) : [...previous, category],
            )
          }
        />
      }
    />
  );
}

test("saved-set actions retain their selection across responsive layouts", async () => {
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  await page.viewport(904, 800);
  await page.renderWithProviders(<SavedSetsExample />);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await page.getByRole("button", { name: "Favourite" }).click();
  await expect
    .element(page.getByRole("button", { name: "Favourite" }))
    .toHaveAttribute("aria-pressed", "true");

  await page.viewport(905, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  const favourite = page.getByRole("button", { name: "Favourite" });
  await expect.element(favourite).toHaveAttribute("aria-pressed", "true");
  await favourite.click();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Bought" }))
    .toHaveAttribute("aria-pressed", "true");

  await page.viewport(904, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Favourite" }))
    .toHaveAttribute("aria-pressed", "false");
  await expect
    .element(page.getByRole("button", { name: "Bought" }))
    .toHaveAttribute("aria-pressed", "true");
});

test("the seed-colour action updates the preference shown in the dialog", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetsExample />
      <PreferencesAction />
    </>,
  );
  const seed = page.getByRole("button", { name: "Seed colour" });
  await seed.click();
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#493C59");
});

test("a keyset without a seed colour cannot change the preference", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetButtons keysetId={katLich.id} selected={[]} seedColor={null} onToggle={() => {}} />
      <PreferencesAction />
    </>,
  );
  const action = page.getByRole("button", { name: "Seed colour" });
  await expect.element(action).toHaveAttribute("aria-disabled", "true");
  action.element().focus();
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#009688");
});
