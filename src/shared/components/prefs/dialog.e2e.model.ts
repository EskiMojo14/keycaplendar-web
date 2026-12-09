import { expect } from "#e2e/fixtures";
import { ComponentObjectModel } from "#e2e/fixtures/base";

export class PreferencesDialog extends ComponentObjectModel {
  action = this.page.getByRole("button", { name: "Preferences" });
  dialog = this.page.getByRole("dialog", { name: "Preferences" });
  haptics = this.dialog.getByRole("switch", { name: "Haptic feedback" });
  seedTab = this.dialog.getByRole("tab", { name: "Seed colour" });
  hexColour = this.dialog.getByRole("textbox", { name: "Hex colour" });
  presetColours = this.dialog.getByRole("button", { name: "Preset colours" });
  restorePalette = this.dialog.getByRole("button", { name: "Use default palette" });
  done = this.dialog.getByRole("button", { name: "Done" });

  option(group: "Theme" | "Contrast" | "Density" | "View", name: string) {
    return this.dialog.getByRole("group", { name: group }).getByRole("button", { name });
  }

  async open() {
    // Clicks before hydration have no handler.
    await expect(async () => {
      await this.action.click();
      await expect(this.dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();
  }
}
