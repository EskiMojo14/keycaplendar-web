import { createRef, useState } from "react";
import type { ChangeEventHandler } from "react";
import { expect, expectTypeOf, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { AutocompleteField, TextField } from "./index";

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

test("multiline uses a typed native textarea, preserves newlines and follows form reset", async () => {
  const textareaRef = createRef<HTMLTextAreaElement>();
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string) => void>();
  const invalidProps = [
    // @ts-expect-error Multiline fields do not have an input type.
    <TextField key="type" label="Invalid" multiline type="email" />,
    // @ts-expect-error Multiline refs must target a textarea.
    <TextField key="ref" label="Invalid" multiline ref={createRef<HTMLInputElement>()} />,
    // @ts-expect-error AutocompleteField must keep a single-line input.
    <AutocompleteField key="autocomplete" label="Invalid" options={[]} multiline />,
  ];
  expect(invalidProps).toHaveLength(3);
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <TextField
        label="Description"
        name="description"
        multiline
        ref={textareaRef}
        defaultValue="Initial description"
        supportingText="Explain the keyset."
        onChange={(event) => {
          expectTypeOf(event.currentTarget).toEqualTypeOf<EventTarget & HTMLTextAreaElement>();
          changed(event.currentTarget.value);
        }}
      />
      <Button type="submit">Save</Button>
      <Button type="reset">Reset</Button>
    </form>,
  );
  const textarea = page.getByRole("textbox", { name: "Description" });
  expect(textareaRef.current).toBeInstanceOf(HTMLTextAreaElement);
  expect(textareaRef.current).toBe(textarea.element());
  await page.getByText("Description", { exact: true }).first().click();
  await expect.element(textarea).toHaveFocus();
  await textarea.fill("First line");
  await userEvent.keyboard("{Enter}Second line");
  await expect.element(textarea).toHaveValue("First line\nSecond line");
  expect(changed).toHaveBeenLastCalledWith("First line\nSecond line");
  await expect.element(textarea).toHaveAccessibleDescription("Explain the keyset.");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("description")).toBe("First line\nSecond line");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(textarea).toHaveValue("Initial description");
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

test("multiline required validation and disabled/read-only behavior remain native", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <TextField label="Description" name="description" multiline required />
      <TextField label="Disabled notes" name="disabled" multiline defaultValue="Omitted" disabled />
      <TextField
        label="Read only notes"
        name="readonly"
        multiline
        defaultValue="Included"
        readOnly
      />
      <TextField
        label="Unavailable notes"
        multiline
        defaultValue="Unchanged"
        aria-disabled="true"
      />
      <Button type="submit">Save</Button>
    </form>,
  );
  const textarea = page.getByRole("textbox", { name: "Description" });
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(textarea).toHaveFocus();
  await expect.element(page.getByRole("textbox", { name: "Disabled notes" })).toBeDisabled();
  const readOnly = page.getByRole("textbox", { name: "Read only notes" });
  await readOnly.click();
  await userEvent.keyboard("Changed");
  await expect.element(readOnly).toHaveValue("Included");
  const unavailable = page.getByRole("textbox", { name: "Unavailable notes" });
  await userEvent.tab();
  await expect.element(unavailable).toHaveFocus();
  await userEvent.keyboard("Changed");
  await expect.element(unavailable).toHaveValue("Unchanged");
  await textarea.fill("Description\nwith details");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("description")).toBe("Description\nwith details");
  expect(submitted.mock.calls[0]?.[0].get("readonly")).toBe("Included");
  expect(submitted.mock.calls[0]?.[0].get("disabled")).toBeNull();
});
