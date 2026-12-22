import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ColorPicker } from "#/shared/components/color-picker";
import { ModalDatePicker } from "#/shared/components/date-time-pickers/date-picker";
import { ImpreciseDatePicker } from "#/shared/components/date-time-pickers/imprecise-date-picker";
import { TextField } from "#/shared/components/text-field";

import { FieldRequirements, RequiredFieldsKey } from ".";

test("asterisk marking shows asterisks on required fields only, explained by the key", async () => {
  await page.render(
    <form>
      <RequiredFieldsKey />
      <TextField label="Name" required />
      <TextField label="Country code" supportingText="e.g. GB" />
    </form>,
  );

  await expect.element(page.getByText("Fields marked * are required.")).toBeVisible();
  await expect.element(page.getByText("Name *")).toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Country code" }))
    .toHaveAccessibleDescription("e.g. GB");
});

test("optional marking drops asterisks and describes optional fields as optional", async () => {
  await page.render(
    <FieldRequirements marking="optional">
      <TextField label="Name" required />
      <TextField label="Country code" supportingText="e.g. GB" />
      <TextField label="Notes" />
    </FieldRequirements>,
  );

  await expect.element(page.getByText("Name", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Name *")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .not.toHaveAccessibleDescription();
  await expect
    .element(page.getByRole("textbox", { name: "Country code" }))
    .toHaveAccessibleDescription("Optional, e.g. GB");
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveAccessibleDescription("Optional");
});

test("required marking drops asterisks and describes required fields as required", async () => {
  await page.render(
    <FieldRequirements marking="required">
      <TextField label="Name" required supportingText="Use the public name." />
      <TextField label="Notes" />
    </FieldRequirements>,
  );

  await expect.element(page.getByText("Name *")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveAccessibleDescription("Required, use the public name.");
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .not.toHaveAccessibleDescription();
});

test("errors replace the requirement text", async () => {
  await page.render(
    <FieldRequirements marking="optional">
      <TextField label="Country code" supportingText="e.g. GB" error="Use a two-letter code." />
    </FieldRequirements>,
  );

  await expect
    .element(page.getByRole("textbox", { name: "Country code" }))
    .toHaveAccessibleDescription("Use a two-letter code.");
});

function OptionalMonth() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <FieldRequirements marking="optional">
      <ImpreciseDatePicker
        label="Group buy end"
        precision="month"
        value={value}
        onValueChange={setValue}
      />
    </FieldRequirements>
  );
}

test("composite fields keep their requirement text while their parts become required", async () => {
  await page.render(<OptionalMonth />);
  const year = page.getByRole("textbox", { name: "Year" });

  await expect.element(year).toHaveAccessibleDescription(/^Optional/);
  await userEvent.type(year, "2026");

  // Entering a year makes the month part natively required, but the date as a whole is optional.
  await expect.element(page.getByRole("combobox", { name: "Month" })).toBeRequired();
  await expect
    .element(page.getByRole("combobox", { name: "Month" }))
    .toHaveAccessibleDescription(/^Optional/);
});

test("picker helper fields are not marked as form fields", async () => {
  await page.render(
    <FieldRequirements marking="optional">
      <ColorPicker label="Seed colour" value="#336699" onValueChange={() => {}} />
      <ModalDatePicker open value="2026-12-02" onOpenChange={() => {}} onValueChange={() => {}} />
    </FieldRequirements>,
  );

  await expect
    .element(page.getByRole("textbox", { name: "Hex colour" }))
    .not.toHaveAccessibleDescription(/Optional/);
  await expect
    .element(page.getByRole("spinbutton", { name: "Tone" }))
    .not.toHaveAccessibleDescription(/Optional/);

  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  await expect
    .element(page.getByRole("textbox", { name: "Date" }))
    .not.toHaveAccessibleDescription(/Optional/);
});
