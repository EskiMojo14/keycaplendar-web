import { useState } from "react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import type {
  ContrastPreference,
  DensityPreference,
  ThemePreference,
} from "#/shared/constants/preferences";

import { ContrastContext, DensityContext, ThemeContext } from "./context";
import { PreferencesAction } from "./dialog";

function PreferencesHarness() {
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [contrast, setContrast] = useState<ContrastPreference>("system");
  const [density, setDensity] = useState<DensityPreference>("medium");

  return (
    <ThemeContext value={{ theme, setTheme }}>
      <ContrastContext value={{ contrast, setContrast }}>
        <DensityContext value={{ density, setDensity }}>
          <PreferencesAction />
        </DensityContext>
      </ContrastContext>
    </ThemeContext>
  );
}

describe("Preferences dialog", () => {
  afterEach(async () => {
    await page.viewport(1280, 800);
  });

  it("uses connected selection controls on desktop and keeps changes when dismissed", async () => {
    await page.viewport(1280, 800);
    await page.render(<PreferencesHarness />);

    const trigger = page.getByRole("button", { name: "Preferences" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Preferences" });
    await expect.element(dialog.getByText("Changes are saved automatically.")).toBeVisible();
    await expect.element(dialog.getByRole("tablist")).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("combobox")).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("group")).toHaveLength(3);

    const dark = dialog.getByRole("group", { name: "Theme" }).getByRole("button", { name: "Dark" });
    const high = dialog
      .getByRole("group", { name: "Contrast" })
      .getByRole("button", { name: "High" });
    const small = dialog
      .getByRole("group", { name: "Density" })
      .getByRole("button", { name: "Small" });
    await dark.click();
    await high.click();
    await small.click();
    await expect.element(dark).toHaveAttribute("aria-pressed", "true");
    await expect.element(high).toHaveAttribute("aria-pressed", "true");
    await expect.element(small).toHaveAttribute("aria-pressed", "true");

    await dialog.getByRole("button", { name: "Done" }).click();
    await expect.element(dialog).not.toBeVisible();
    await expect.element(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dark).toHaveAttribute("aria-pressed", "true");
  });

  it("uses editable autocomplete fields on phones and shares selections across layouts", async () => {
    await page.viewport(320, 640);
    await page.render(<PreferencesHarness />);
    await page.getByRole("button", { name: "Preferences" }).click();

    const dialog = page.getByRole("dialog", { name: "Preferences" });
    await expect.element(dialog.getByRole("group")).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("combobox", { name: "Theme" })).toHaveValue("System");
    await expect.element(dialog.getByRole("combobox", { name: "Density" })).toHaveValue("Medium");

    const contrast = dialog.getByRole("combobox", { name: "Contrast" });
    await contrast.fill("hi");
    await expect.element(dialog.getByRole("option", { name: "High" })).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect.element(contrast).toHaveValue("High");
    await expect.element(contrast).toHaveAttribute("aria-expanded", "false");

    await page.viewport(1280, 800);
    const contrastGroup = dialog.getByRole("group", { name: "Contrast" });
    await expect
      .element(contrastGroup.getByRole("button", { name: "High" }))
      .toHaveAttribute("aria-pressed", "true");
  });
});
