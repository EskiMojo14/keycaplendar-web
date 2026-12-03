import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { MdSymbol } from "#/shared/components/symbol";

import { Switch } from "./index";

test("switches validate, submit and reset through their native checkbox in an external form", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(checked: boolean) => void>();
  await page.render(
    <>
      <form
        id="switch-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data);
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <Switch
        aria-label="Publish"
        name="publish"
        value="yes"
        form="switch-form"
        required
        onCheckedChange={changed}
      />
      <fieldset disabled>
        <Switch aria-label="Disabled" name="disabled" form="switch-form" defaultChecked />
      </fieldset>
    </>,
  );
  const control = page.getByRole("switch", { name: "Publish" });
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(control).toHaveFocus();
  await control.click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.lastCall?.[0].get("publish")).toBe("yes");
  expect(submitted.mock.lastCall?.[0].has("disabled")).toBe(false);
  changed.mockClear();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(control).not.toBeChecked();
  expect(changed).not.toHaveBeenCalled();
});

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
