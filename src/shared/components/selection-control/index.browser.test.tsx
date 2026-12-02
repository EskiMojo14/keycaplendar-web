import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Checkbox } from "#/shared/components/checkbox";
import { RadioButton } from "#/shared/components/radio-button";

function DeliveryForm() {
  const [result, setResult] = useState("Not submitted");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        setResult(JSON.stringify([...values]));
      }}
    >
      <fieldset>
        <legend>Delivery</legend>
        <RadioButton name="delivery" value="standard" required>
          Standard
        </RadioButton>
        <RadioButton name="delivery" value="express">
          Express
        </RadioButton>
      </fieldset>
      <Checkbox name="confirm" value="yes" required>
        Confirm delivery details
      </Checkbox>
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
      <output>{result}</output>
    </form>
  );
}

test("validates selections, submits native values, and resets both controls", async () => {
  await page.render(<DeliveryForm />);

  const express = page.getByRole("radio", { name: "Express" });
  const confirm = page.getByRole("checkbox", { name: "Confirm delivery details" });
  const save = page.getByRole("button", { name: "Save" });
  const status = page.getByRole("status");

  await page.getByText("Confirm delivery details").click();
  await save.click();
  await expect.element(status).toHaveTextContent("Not submitted");

  await page.getByText("Express", { exact: true }).click();
  await confirm.click();
  await save.click();
  await expect.element(status).toHaveTextContent("Not submitted");

  await confirm.click();
  await save.click();
  await expect.element(status).toHaveTextContent('[["delivery","express"],["confirm","yes"]]');

  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(express).not.toBeChecked();
  await expect.element(confirm).not.toBeChecked();
});

test("keeps the native mixed state until the caller clears it", async () => {
  const { rerender } = await page.render(<Checkbox aria-label="Select all" indeterminate />);
  const checkbox = page.getByRole("checkbox", { name: "Select all" });

  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(checkbox).toBePartiallyChecked();

  await rerender(<Checkbox aria-label="Select all" />);
  await expect.element(checkbox).not.toBePartiallyChecked();
  await expect.element(checkbox).toBeChecked();
});
