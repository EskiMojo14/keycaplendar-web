import { createRef, useState } from "react";
import type { ChangeEventHandler } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { TextField } from "./index";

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

test("uncontrolled values follow native form reset", async () => {
  await page.render(
    <form>
      <TextField label="Keyset name" name="keyset" defaultValue="Initial name" />
      <Button type="reset">Reset</Button>
    </form>,
  );
  const input = page.getByRole("textbox", { name: "Keyset name" });
  await input.fill("Edited name");
  await expect.element(input).toHaveValue("Edited name");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Initial name");
});

test("disabled and read-only fields preserve native focus and submission behavior", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <TextField label="Unavailable" name="disabled" defaultValue="Omitted" disabled />
      <TextField label="Read only" name="readonly" defaultValue="Included" readOnly />
      <TextField label="Unavailable but focusable" defaultValue="Unchanged" aria-disabled="true" />
      <Button type="submit">Save</Button>
    </form>,
  );
  const readOnly = page.getByRole("textbox", { name: "Read only" });
  await expect.element(page.getByRole("textbox", { name: "Unavailable" })).toBeDisabled();
  await userEvent.tab();
  await expect.element(readOnly).toHaveFocus();
  await userEvent.keyboard("Changed");
  await expect.element(readOnly).toHaveValue("Included");
  await userEvent.tab();
  const ariaDisabled = page.getByRole("textbox", { name: "Unavailable but focusable" });
  await expect.element(ariaDisabled).toHaveFocus();
  await userEvent.keyboard("Changed");
  await expect.element(ariaDisabled).toHaveValue("Unchanged");
  await page.getByRole("button", { name: "Save" }).click();
  const data = submitted.mock.calls[0]?.[0];
  expect(data?.get("disabled")).toBeNull();
  expect(data?.get("readonly")).toBe("Included");
});

test("native required validation blocks submission and focuses the field", async () => {
  const submitted = vi.fn<() => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted();
      }}
    >
      <TextField label="Keyset name" name="keyset" required />
      <Button type="submit">Save</Button>
    </form>,
  );
  const input = page.getByRole("textbox", { name: "Keyset name" });
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(input).toHaveFocus();
  await input.fill("GMK Example");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenCalledOnce();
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
          aria-label="Clear search"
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
