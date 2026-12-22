import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { ColorField } from ".";
import type { ColorFieldProps } from ".";

function ControlledColorField({ value: initialValue, onValueChange, ...props }: ColorFieldProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <ColorField
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

test("the swatch describes an empty field and fills it with the chosen colour", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(<ControlledColorField label="Hex colour" value="" onValueChange={changed} />);
  const field = page.getByRole("textbox", { name: "Hex colour" });
  const swatch = page.getByLabelText("Choose colour");
  await expect
    .element(swatch)
    .toHaveAccessibleDescription("No valid hex colour entered. The picker starts at black.");

  await swatch.fill("#123456");
  await expect.element(field).toHaveValue("123456");
  expect(changed).toHaveBeenLastCalledWith("#123456");
});

test("disabled colour fields cannot be edited", async () => {
  await page.render(
    <ColorField label="Hex colour" value="#123456" onValueChange={() => {}} disabled />,
  );
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toBeDisabled();
  await expect.element(page.getByLabelText("Choose colour")).toBeDisabled();
});

test("valid hex text normalizes on blur", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <>
      <ControlledColorField label="Hex colour" value="" onValueChange={changed} />
      <button type="button">Continue</button>
    </>,
  );
  const field = page.getByRole("textbox", { name: "Hex colour" });
  await field.fill("abc");
  await expect.element(field).toHaveValue("abc");
  expect(changed).toHaveBeenLastCalledWith("#abc");

  await page.getByRole("button", { name: "Continue" }).click();
  await expect.element(field).toHaveValue("aabbcc");
  expect(changed).toHaveBeenLastCalledWith("#aabbcc");
});

test("pasted hex text ignores surrounding whitespace", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(<ControlledColorField label="Hex colour" value="" onValueChange={changed} />);
  const field = page.getByRole("textbox", { name: "Hex colour" });
  await field.fill("  #abc");
  await expect.element(field).toHaveValue("abc");
  expect(changed).toHaveBeenLastCalledWith("#abc");
});
