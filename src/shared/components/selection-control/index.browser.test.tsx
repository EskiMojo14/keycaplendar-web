import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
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

test("external checkbox and radio groups preserve native defaults, omission and cancelled resets", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<() => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="delivery-options"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data);
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <Checkbox
        name="extras"
        value="wrap"
        form="delivery-options"
        defaultChecked
        onChange={changed}
      >
        Gift wrap
      </Checkbox>
      <Checkbox name="extras" value="note" form="delivery-options" onChange={changed}>
        Gift note
      </Checkbox>
      <RadioButton
        name="delivery"
        value="standard"
        form="delivery-options"
        defaultChecked
        onChange={changed}
      >
        Standard
      </RadioButton>
      <RadioButton name="delivery" value="express" form="delivery-options" onChange={changed}>
        Express
      </RadioButton>
      <fieldset disabled>
        <Checkbox name="disabled-extra" form="delivery-options" defaultChecked>
          Disabled extra
        </Checkbox>
        <RadioButton
          name="disabled-delivery"
          value="disabled"
          form="delivery-options"
          defaultChecked
        >
          Disabled delivery
        </RadioButton>
      </fieldset>
    </>,
  );
  const wrap = page.getByRole("checkbox", { name: "Gift wrap" });
  const note = page.getByRole("checkbox", { name: "Gift note" });
  const standard = page.getByRole("radio", { name: "Standard", exact: true });
  const express = page.getByRole("radio", { name: "Express", exact: true });
  await note.click();
  await express.click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.lastCall?.[0].getAll("extras")).toEqual(["wrap", "note"]);
  expect(submitted.mock.lastCall?.[0].getAll("delivery")).toEqual(["express"]);
  expect(submitted.mock.lastCall?.[0].has("disabled-extra")).toBe(false);
  expect(submitted.mock.lastCall?.[0].has("disabled-delivery")).toBe(false);
  await wrap.click();
  changed.mockClear();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(wrap).not.toBeChecked();
  await expect.element(note).toBeChecked();
  await expect.element(express).toBeChecked();
  cancelReset = false;
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(wrap).toBeChecked();
  await expect.element(note).not.toBeChecked();
  await expect.element(standard).toBeChecked();
  await expect.element(express).not.toBeChecked();
  expect(changed).not.toHaveBeenCalled();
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
