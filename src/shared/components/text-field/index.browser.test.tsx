import { createRef, useState } from "react";
import type { ChangeEventHandler } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { TextField } from ".";

test("a visible label focuses the native input and descriptions retain caller context", async () => {
  const inputRef = createRef<HTMLInputElement>();
  await page.render(
    <>
      <p id="context">Shown on the calendar.</p>
      <TextField
        label="Keyset name"
        name="keyset"
        ref={inputRef}
        supportingText="Use the public name."
        aria-describedby="context"
      />
    </>,
  );
  const input = page.getByRole("textbox", { name: "Keyset name" });
  expect(inputRef.current).toBe(input.element());
  await expect
    .element(input)
    .toHaveAccessibleDescription("Shown on the calendar. Use the public name.");
  await page.getByText("Keyset name", { exact: true }).first().click();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("GMK Example");
  await expect.element(input).toHaveValue("GMK Example");
});

test("controlled values and error descriptions update without replacing the input", async () => {
  const onChange = vi.fn<ChangeEventHandler<HTMLInputElement>>();
  const { rerender } = await page.render(
    <TextField
      label="Email"
      value="example"
      onChange={onChange}
      supportingText="Your contact address."
    />,
  );
  const input = page.getByRole("textbox", { name: "Email" });
  const originalInput = input.element();
  await rerender(
    <TextField
      label="Email"
      type="email"
      value="example"
      onChange={onChange}
      error="Enter a full email address."
    />,
  );
  await expect.element(input).toHaveAttribute("aria-invalid", "true");
  await expect.element(input).toHaveAccessibleDescription("Enter a full email address.");
  await expect.element(page.getByText("Your contact address.")).not.toBeInTheDocument();
  await rerender(
    <TextField
      label="Email"
      type="email"
      value="example@example.com"
      onChange={onChange}
      supportingText="Your contact address."
    />,
  );
  expect(input.element()).toBe(originalInput);
  await expect.element(input).toHaveValue("example@example.com");
  await expect.element(input).not.toHaveAttribute("aria-invalid", "true");
  await expect.element(input).toHaveAccessibleDescription("Your contact address.");
});

test("aria-disabled fields stay focusable but cannot be edited", async () => {
  await page.render(
    <>
      <TextField label="Unavailable name" defaultValue="Unchanged" aria-disabled="true" />
      <TextField
        label="Unavailable notes"
        multiline
        defaultValue="Unchanged"
        aria-disabled="true"
      />
    </>,
  );
  for (const name of ["Unavailable name", "Unavailable notes"]) {
    const field = page.getByRole("textbox", { name });
    await userEvent.tab();
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard("Changed");
    await expect.element(field).toHaveValue("Unchanged");
  }
});

interface ClearableFieldProps {
  disabled?: boolean;
}

function ClearableField({ disabled }: ClearableFieldProps) {
  const [value, setValue] = useState("Example");
  return (
    <TextField
      label="Search keysets"
      disabled={disabled}
      value={value}
      onChange={(event) => setValue(event.currentTarget.value)}
      trailingIcon={
        <IconButton
          tooltip="Clear search"
          color="standard"
          icon={<MdSymbol>close</MdSymbol>}
          onClick={() => setValue("")}
        />
      }
    />
  );
}

test("a trailing icon button remains accessible and clears a controlled field", async () => {
  const { rerender } = await page.render(
    <>
      <ClearableField />
      <Button>Next</Button>
    </>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("textbox", { name: "Search keysets" })).toHaveFocus();
  await userEvent.tab();
  const clear = page.getByRole("button", { name: "Clear search" });
  await expect.element(clear).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("textbox", { name: "Search keysets" })).toHaveValue("");
  await rerender(
    <>
      <ClearableField disabled />
      <Button>Next</Button>
    </>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Next" })).toHaveFocus();
});

test("multiline fields forward their textarea ref, label focus, changes and description", async () => {
  const textareaRef = createRef<HTMLTextAreaElement>();
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <TextField
      label="Description"
      multiline
      ref={textareaRef}
      supportingText="Explain the keyset."
      onChange={(event) => {
        changed(event.currentTarget.value);
      }}
    />,
  );
  const textarea = page.getByRole("textbox", { name: "Description" });
  expect(textareaRef.current).toBeInstanceOf(HTMLTextAreaElement);
  expect(textareaRef.current).toBe(textarea.element());
  await expect.element(textarea).toHaveAccessibleDescription("Explain the keyset.");
  await page.getByText("Description", { exact: true }).first().click();
  await expect.element(textarea).toHaveFocus();
  await userEvent.keyboard("First line{Enter}Second line");
  expect(changed).toHaveBeenLastCalledWith("First line\nSecond line");
});

test("controlled multiline updates retain the textarea and accessible validation feedback", async () => {
  const changed = vi.fn<ChangeEventHandler<HTMLTextAreaElement>>();
  const { rerender } = await page.render(
    <TextField
      label="Description"
      multiline
      value="First\nSecond\nThird\nFourth"
      onChange={changed}
    />,
  );
  const textarea = page.getByRole("textbox", { name: "Description" });
  const original = textarea.element();
  await rerender(
    <TextField
      label="Description"
      multiline
      value="Short"
      onChange={changed}
      error="Add detail."
    />,
  );
  expect(textarea.element()).toBe(original);
  await expect.element(textarea).toHaveValue("Short");
  await expect.element(textarea).toHaveAttribute("aria-invalid", "true");
  await expect.element(textarea).toHaveAccessibleDescription("Add detail.");
  await rerender(
    <TextField
      label="Description"
      multiline
      value=""
      onChange={changed}
      placeholder="Write here"
    />,
  );
  await expect.element(textarea).toHaveValue("");
  await expect.element(textarea).toHaveAttribute("placeholder", "Write here");
  await expect.element(textarea).not.toHaveAttribute("aria-invalid", "true");
});

test("prefixes and suffixes describe the input before its supporting text", async () => {
  await page.render(
    <TextField label="Price" prefix="$" suffix="each" supportingText="Before shipping." />,
  );

  await expect
    .element(page.getByRole("textbox", { name: "Price" }))
    .toHaveAccessibleDescription("$ each Before shipping.");
});

test("readPrefix={false} leaves the prefix out of the description", async () => {
  await page.render(
    <TextField label="Hex" prefix="#" readPrefix={false} supportingText="e.g. ff0000" />,
  );

  await expect
    .element(page.getByRole("textbox", { name: "Hex" }))
    .toHaveAccessibleDescription("e.g. ff0000");
});
