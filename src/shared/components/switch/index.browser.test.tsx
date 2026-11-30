import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { MdSymbol } from "#/shared/components/symbol";

import { Switch } from "./index";

function LabelledSwitch({ disabled }: { disabled?: boolean }) {
  const [checked, setChecked] = useState(false);

  return (
    <>
      <label id="wifi-label" htmlFor="wifi">
        Wi-Fi
      </label>
      <Switch
        id="wifi"
        aria-labelledby="wifi-label"
        checked={checked}
        disabled={disabled}
        onCheckedChange={setChecked}
        selectedIcon={<MdSymbol>check</MdSymbol>}
        unselectedIcon={<MdSymbol>close</MdSymbol>}
      />
    </>
  );
}

test("toggles by pointer, keyboard, and its external label with haptic feedback", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(<LabelledSwitch />);

  const control = page.getByRole("switch", { name: "Wi-Fi" });
  await expect.element(control).not.toBeChecked();

  await control.click();
  await expect.element(control).toBeChecked();

  await userEvent.keyboard(" ");
  await expect.element(control).not.toBeChecked();

  await page.getByText("Wi-Fi").click();
  await expect.element(control).toBeChecked();

  expect(triggerHaptic).toHaveBeenCalledTimes(3);
  expect(triggerHaptic).toHaveBeenCalledWith("selection");
});

test("does not toggle while disabled", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(<LabelledSwitch disabled />);

  const control = page.getByRole("switch", { name: "Wi-Fi" });
  await expect.element(control).toBeDisabled();
  await control.click({ force: true });

  await expect.element(control).not.toBeChecked();
  expect(triggerHaptic).not.toHaveBeenCalled();
});
