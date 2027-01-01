import * as accountCopy from "#/routes/-components/account-menu/copy";
import { colourLabels } from "#/shared/components/color-picker/copy";
import type { ExtendedColor } from "#/shared/constants/colors";
import { expect, waitForHydration } from "#e2e/fixtures";
import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

export class PreferencesDialog extends ComponentObjectModel {
  accountButton = this.page
    .getByRole("banner")
    .getByRole("button", { name: accountCopy.label, exact: true });
  menuItem = this.page.getByRole("menuitem", { name: copy.title, exact: true });
  dialog = this.page.getByRole("dialog", { name: copy.title });
  haptics = this.dialog.getByRole("switch", { name: "Haptic feedback" });
  generalTab = this.dialog.getByRole("tab", { name: copy.general });
  seedTab = this.dialog.getByRole("tab", { name: "Seed colour" });
  hexColour = this.dialog.getByRole("textbox", { name: "Hex colour" });
  hueSlider = this.dialog.getByRole("slider", { name: "Hue" });
  presetColours = this.dialog.getByRole("button", { name: "Preset colours" });
  restorePalette = this.dialog.getByRole("button", { name: "Use default palette" });
  done = this.dialog.getByRole("button", { name: "Done" });

  getPreset(colour: ExtendedColor) {
    return this.page.getByRole("button", { name: colourLabels[colour], exact: true });
  }

  option(group: "Theme" | "Contrast" | "Colour style" | "Density" | "View", name: string) {
    return this.dialog.getByRole("group", { name: group }).getByRole("button", { name });
  }

  async open() {
    await waitForHydration(this.page);
    await this.accountButton.click();
    await this.menuItem.click();
    await expect(this.dialog).toBeVisible();
  }
}
