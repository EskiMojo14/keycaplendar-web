import { colourLabels } from "#/shared/components/color-picker/copy";
import type { ExtendedColor } from "#/shared/constants/colors";
import { expect, waitForHydration } from "#e2e/fixtures";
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

  getPreset(colour: ExtendedColor) {
    return this.page.getByRole("button", { name: colourLabels[colour], exact: true });
  }

  option(group: "Theme" | "Contrast" | "Density" | "View", name: string) {
    return this.dialog.getByRole("group", { name: group }).getByRole("button", { name });
  }

  async open() {
    await waitForHydration(this.page);
    await this.action.click();
    await expect(this.dialog).toBeVisible();
  }
}
