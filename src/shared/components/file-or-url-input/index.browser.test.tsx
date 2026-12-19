import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { FileOrUrlInput } from ".";
import type { FileOrUrlValue } from ".";

interface ImageFormProps {
  onValueChange: (value: FileOrUrlValue) => void;
}

function ImageForm({ onValueChange }: ImageFormProps) {
  const [value, setValue] = useState<FileOrUrlValue>(null);
  // Form libraries such as Formisch validate on submit without native validation.
  return (
    <form noValidate onSubmit={(event) => event.preventDefault()}>
      <FileOrUrlInput
        label="Image"
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onValueChange(next);
        }}
        required
      />
      <button type="submit">Save</button>
    </form>
  );
}

test("retains the value across source changes until it is replaced", async () => {
  using changed = vi.fn<(value: FileOrUrlValue) => void>();
  await page.render(<ImageForm onValueChange={changed} />);
  const file = new File(["image"], "keyset.png", { type: "image/png" });
  await userEvent.upload(page.getByRole("button", { name: "Image" }), file);
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ name: "keyset.png" }));

  await page.getByRole("button", { name: "URL" }).click();
  expect(changed).toHaveBeenCalledOnce();
  const url = page.getByRole("textbox", { name: "Image" });
  await url.fill("https://example.com/keyset.png");
  expect(changed).toHaveBeenLastCalledWith("https://example.com/keyset.png");
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(page.getByRole("button", { name: "Image" })).toHaveValue("");
  expect(changed).toHaveBeenLastCalledWith("https://example.com/keyset.png");

  const replacement = new File(["replacement"], "replacement.png", { type: "image/png" });
  await userEvent.upload(page.getByRole("button", { name: "Image" }), replacement);
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ name: "replacement.png" }));
});

test("submitting reveals an invalid retained URL behind the file tab", async () => {
  using changed = vi.fn<(value: FileOrUrlValue) => void>();
  await page.render(<ImageForm onValueChange={changed} />);
  await page.getByRole("button", { name: "URL" }).click();
  const url = page.getByRole("textbox", { name: "Image" });
  await url.fill("not a URL");
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(url).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Save" }).click();
  await expect.element(url).toBeVisible();
  await expect.element(page.getByRole("button", { name: "URL" })).toBePressed();
});

test("a disabled fieldset disables both choices", async () => {
  await page.render(
    <fieldset disabled>
      <legend>Image details</legend>
      <FileOrUrlInput label="Image" value={null} onValueChange={() => {}} />
    </fieldset>,
  );
  await expect.element(page.getByRole("button", { name: "URL" })).toBeDisabled();
  await expect.element(page.getByRole("button", { name: "Image" })).toBeDisabled();
});

test("native validation reveals an invalid retained URL behind the file tab", async () => {
  using changed = vi.fn<(value: FileOrUrlValue) => void>();
  using submitted = vi.fn<() => void>();
  function NativeForm() {
    const [value, setValue] = useState<FileOrUrlValue>(null);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted();
        }}
      >
        <FileOrUrlInput
          label="Image"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            changed(next);
          }}
        />
        <button type="submit">Save</button>
      </form>
    );
  }
  await page.render(<NativeForm />);
  await page.getByRole("button", { name: "URL" }).click();
  const url = page.getByRole("textbox", { name: "Image" });
  await url.fill("not a URL");
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(url).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Save" }).click();
  await expect.element(url).toBeVisible();
  await expect.element(url).toHaveFocus();
  await expect.element(page.getByRole("button", { name: "URL" })).toBePressed();
  expect(submitted).not.toHaveBeenCalled();
});

test("native reset keeps the current controlled file without callbacks", async () => {
  using changed = vi.fn<(value: FileOrUrlValue) => void>();
  function ResettableForm() {
    const [value, setValue] = useState<FileOrUrlValue>(null);
    return (
      <form>
        <FileOrUrlInput
          label="Image"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            changed(next);
          }}
        />
        <button type="reset">Reset</button>
      </form>
    );
  }
  await page.render(<ResettableForm />);
  const input = page.getByRole("button", { name: "Image" });
  await userEvent.upload(input, new File(["image"], "keyset.png", { type: "image/png" }));
  expect(changed).toHaveBeenCalledOnce();

  await page.getByRole("button", { name: "Reset" }).click();
  await expect
    .poll(() => {
      const element = input.element();
      return element instanceof HTMLInputElement ? element.files?.[0]?.name : undefined;
    })
    .toBe("keyset.png");
  expect(changed).toHaveBeenCalledOnce();
});
