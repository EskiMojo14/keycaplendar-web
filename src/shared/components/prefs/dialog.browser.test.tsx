import { act, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import type {
  ContrastPreference,
  DensityPreference,
  ThemePreference,
  ViewPreference,
} from "#/shared/constants/preferences";
import { useFakeTimers } from "#test/common/fake-timers";

import {
  ContrastContext,
  DensityContext,
  HapticsContext,
  SeedColorContext,
  SoundContext,
  ThemeContext,
  ViewContext,
} from "./context";
import { PreferencesAction } from "./dialog";
import { SeedColorPreviewProvider } from "./provider";

function PreferencesHarness({ onSeedSave }: { onSeedSave?: (hex: string | null) => void }) {
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [contrast, setContrast] = useState<ContrastPreference>("system");
  const [density, setDensity] = useState<DensityPreference>("medium");
  const [view, setView] = useState<ViewPreference>("card");
  const [seedColor, setSeed] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [haptics, setHaptics] = useState(true);
  const setSeedColor = (hex: string | null) => {
    setSeed(hex);
    onSeedSave?.(hex);
  };

  return (
    <SeedColorPreviewProvider>
      <ThemeContext value={{ theme, setTheme }}>
        <ContrastContext value={{ contrast, setContrast }}>
          <DensityContext value={{ density, setDensity }}>
            <ViewContext value={{ view, setView }}>
              <SeedColorContext value={{ seedColor, setSeedColor }}>
                <SoundContext value={{ sound, setSound }}>
                  <HapticsContext value={{ haptics, setHaptics }}>
                    <PreferencesAction />
                  </HapticsContext>
                </SoundContext>
              </SeedColorContext>
            </ViewContext>
          </DensityContext>
        </ContrastContext>
      </ThemeContext>
    </SeedColorPreviewProvider>
  );
}

describe("Preferences dialog", () => {
  afterEach(async () => {
    await page.viewport(1280, 800);
  });

  it("uses connected selection controls on desktop and keeps changes when dismissed", async () => {
    using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
    await page.viewport(1280, 800);
    await page.render(<PreferencesHarness />);

    const trigger = page.getByRole("button", { name: "Preferences" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Preferences" });
    await expect.element(dialog.getByText("Changes are saved automatically.")).toBeVisible();
    await expect
      .element(dialog.getByRole("tab", { name: "General" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(dialog.getByRole("combobox")).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("group")).toHaveLength(4);

    const dark = dialog.getByRole("group", { name: "Theme" }).getByRole("button", { name: "Dark" });
    const high = dialog
      .getByRole("group", { name: "Contrast" })
      .getByRole("button", { name: "High" });
    const small = dialog
      .getByRole("group", { name: "Density" })
      .getByRole("button", { name: "Small" });
    const list = dialog.getByRole("group", { name: "View" }).getByRole("button", { name: "List" });
    await dialog
      .getByRole("group", { name: "Theme" })
      .getByRole("button", { name: "System" })
      .click();
    expect(triggerHaptic).not.toHaveBeenCalled();
    await dark.click();
    expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
    await high.click();
    await small.click();
    await list.click();
    expect(triggerHaptic).toHaveBeenCalledTimes(4);
    await expect.element(dark).toHaveAttribute("aria-pressed", "true");
    await expect.element(high).toHaveAttribute("aria-pressed", "true");
    await expect.element(small).toHaveAttribute("aria-pressed", "true");
    await expect.element(list).toHaveAttribute("aria-pressed", "true");

    await dialog.getByRole("button", { name: "Done" }).click();
    await expect.element(dialog).not.toBeVisible();
    await expect.element(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dark).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles sound with audible confirmation and credits the sounds", async () => {
    using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
    await page.render(<PreferencesHarness />);
    await page.getByRole("button", { name: "Preferences" }).click();

    const dialog = page.getByRole("dialog", { name: "Preferences" });
    const sound = dialog.getByRole("switch", { name: "Sound" });
    await expect.element(sound).toBeChecked();
    await expect
      .element(sound)
      .toHaveAccessibleDescription("Sounds by Google, licensed under CC BY 4.0");
    await expect
      .element(dialog.getByRole("link", { name: "CC BY 4.0" }))
      .toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");

    await dialog.getByText("Sound", { exact: true }).click();
    await expect.element(sound).not.toBeChecked();
    await expect.poll(() => start.mock.calls.length).toBe(1);
    await sound.click();
    await expect.element(sound).toBeChecked();
    await expect.poll(() => start.mock.calls.length).toBe(2);
  });

  it("disables haptics without vibrating and restores them independently of sound", async () => {
    using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
    await page.render(<PreferencesHarness />);
    await page.getByRole("button", { name: "Preferences" }).click();
    const dialog = page.getByRole("dialog", { name: "Preferences" });
    const haptics = dialog.getByRole("switch", { name: "Haptic feedback" });
    const sound = dialog.getByRole("switch", { name: "Sound" });
    await expect.element(haptics).toBeChecked();

    await haptics.click();
    await expect.element(haptics).not.toBeChecked();
    expect(trigger).not.toHaveBeenCalled();
    await dialog
      .getByRole("group", { name: "Theme" })
      .getByRole("button", { name: "Dark" })
      .click();
    expect(trigger).not.toHaveBeenCalled();
    await expect.element(sound).toBeChecked();
    await sound.click();
    await expect.element(sound).not.toBeChecked();
    await dialog.getByRole("tab", { name: "Seed colour" }).click();
    await dialog.getByRole("tab", { name: "General" }).click();
    expect(trigger).not.toHaveBeenCalled();

    await haptics.click();
    await expect.element(haptics).toBeChecked();
    expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
    await dialog
      .getByRole("group", { name: "Theme" })
      .getByRole("button", { name: "Light" })
      .click();
    expect(trigger).toHaveBeenCalledTimes(2);
  });

  it("saves the settled seed, retains it on reopen, and restores the default", async () => {
    const saved = vi.fn<(hex: string | null) => void>();
    await page.render(<PreferencesHarness onSeedSave={saved} />);
    const trigger = page.getByRole("button", { name: "Preferences" });
    await trigger.click();
    await page.getByRole("tab", { name: "General" }).click();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    const panel = page.getByRole("tabpanel", { name: "Seed colour" });
    const hex = panel.getByRole("textbox", { name: "Hex colour" });
    await expect.element(hex).toHaveValue("#009688");
    const input = hex.element();
    if (!(input instanceof HTMLInputElement)) throw new Error("The colour field is not an input.");
    {
      using fakeTimers = useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
      // Locator actions can advance fake time while awaiting Playwright.
      const replaceColour = (value: string) => {
        input.setRangeText(value, 0, input.value.length, "end");
        input.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            data: value,
            inputType: "insertReplacementText",
          }),
        );
      };
      act(() => replaceColour("#abcdef"));
      act(() => replaceColour("#123456"));
      expect(input.value).toBe("#123456");
      expect(saved).not.toHaveBeenCalled();
      fakeTimers.advanceTimersByTime(449);
      expect(saved).not.toHaveBeenCalled();
      act(() => {
        fakeTimers.advanceTimersByTime(1);
      });
      expect(saved.mock.calls).toEqual([["#123456"]]);
    }
    await hex.fill("#445566");
    await page.getByRole("button", { name: "Done" }).click();
    await expect.poll(() => saved.mock.lastCall).toEqual(["#445566"]);
    await trigger.click();
    await expect.element(hex).toHaveValue("#445566");
    await panel.getByRole("button", { name: "Preset colours" }).click();
    await panel.getByRole("button", { name: "Use default palette" }).click();
    expect(saved).toHaveBeenLastCalledWith(null);
    await expect.element(hex).toHaveValue("#009688");
  });

  it("distinguishes no seed color from an explicit teal preset", async () => {
    const saved = vi.fn<(hex: string | null) => void>();
    await page.render(<PreferencesHarness onSeedSave={saved} />);
    await page.getByRole("button", { name: "Preferences" }).click();
    await page.getByRole("tab", { name: "General" }).click();
    await userEvent.keyboard("{ArrowRight}{Enter}");

    await page.getByRole("button", { name: "Preset colours" }).click();
    const palette = page.getByRole("group", { name: "Preset colours" });
    const teal = palette.getByRole("button", { name: "Teal" });
    const reset = palette.getByRole("button", { name: "Use default palette" });
    await expect.element(palette.getByRole("button")).toHaveLength(21);
    await expect.element(teal).toHaveAttribute("aria-pressed", "false");
    await expect.element(reset).toBeDisabled();

    await teal.click();
    await expect.element(teal).toHaveAttribute("aria-pressed", "true");
    await expect.element(reset).toBeEnabled();
    await expect.poll(() => saved.mock.calls).toEqual([["#009688"]]);

    await reset.click();
    expect(saved).toHaveBeenLastCalledWith(null);
    await expect.element(teal).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the selected panel usable after rapid keyboard tab changes", async () => {
    await page.viewport(1280, 1000);
    await page.render(<PreferencesHarness />);
    const trigger = page.getByRole("button", { name: "Preferences" });
    await trigger.click();
    const general = page.getByRole("tab", { name: "General" });
    await general.click();
    await userEvent.keyboard("{ArrowRight}{Enter}{ArrowLeft}{Enter}{ArrowRight}{Enter}");
    const seed = page.getByRole("tab", { name: "Seed colour" });
    await expect.element(seed).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#009688");
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(trigger).toHaveFocus();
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
