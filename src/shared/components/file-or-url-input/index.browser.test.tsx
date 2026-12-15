import { radEventListeners } from "rad-event-listeners";
import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { FileOrUrlInput } from ".";
import type { FileOrUrlValue } from ".";

test("retains and submits the value across source changes until it is replaced", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  function Form() {
    const [value, setValue] = useState<FileOrUrlValue>(null);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted(new FormData(event.currentTarget));
        }}
      >
        <FileOrUrlInput
          label="Image"
          name="image"
          value={value}
          onValueChange={setValue}
          required
        />
        <button type="submit">Save</button>
      </form>
    );
  }
  await page.render(<Form />);
  const save = page.getByRole("button", { name: "Save" });
  await save.click();
  expect(submitted).not.toHaveBeenCalled();
  const file = new File(["image"], "keyset.png", { type: "image/png" });
  await userEvent.upload(page.getByRole("button", { name: "Image" }), file);
  await save.click();
  expect(submitted.mock.calls[0]?.[0].getAll("image")).toMatchObject([{ name: "keyset.png" }]);

  await page.getByRole("button", { name: "URL" }).click();
  await save.click();
  expect(submitted.mock.calls[1]?.[0].getAll("image")).toMatchObject([{ name: "keyset.png" }]);
  const url = page.getByRole("textbox", { name: "Image" });
  await url.fill("not a URL");
  await page.getByRole("button", { name: "File" }).click();
  await save.click();
  expect(submitted).toHaveBeenCalledTimes(2);
  await expect.element(url).toBeVisible();
  await expect.element(url).toHaveFocus();
  await url.fill("https://example.com/keyset.png");
  await save.click();
  expect(submitted.mock.calls[2]?.[0].getAll("image")).toEqual(["https://example.com/keyset.png"]);
  await page.getByRole("button", { name: "File" }).click();
  await expect.element(page.getByRole("button", { name: "Image" })).toHaveValue("");
  await save.click();
  expect(submitted.mock.calls[3]?.[0].getAll("image")).toEqual(["https://example.com/keyset.png"]);
  const replacement = new File(["replacement"], "replacement.png", { type: "image/png" });
  await userEvent.upload(page.getByRole("button", { name: "Image" }), replacement);
  await save.click();
  expect(submitted.mock.calls[4]?.[0].getAll("image")).toMatchObject([{ name: "replacement.png" }]);
  await page.getByRole("button", { name: "URL" }).click();
  await url.fill("https://example.com/other.png");
  await url.clear();
  await save.click();
  expect(submitted).toHaveBeenCalledTimes(5);
});

test("external controlled values and reset preserve native form semantics", async ({
  onTestFinished,
}) => {
  const file = new File(["image"], "initial.png");
  const onValueChange = vi.fn<(value: FileOrUrlValue) => void>();
  function Form() {
    const [value, setValue] = useState<FileOrUrlValue>(file);
    return (
      <>
        <form id="image-form">
          <button type="reset">Reset</button>
        </form>
        <FileOrUrlInput
          label="Image"
          name="image"
          form="image-form"
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      </>
    );
  }
  await page.render(<Form />);
  const form = document.querySelector<HTMLFormElement>("#image-form");
  if (!form) throw new Error("Expected form");
  expect(new FormData(form).get("image")).toMatchObject({ name: "initial.png" });
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.poll(() => new FormData(form).get("image")).toMatchObject({ name: "initial.png" });
  expect(onValueChange).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "URL" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.poll(() => new FormData(form).get("image")).toMatchObject({ name: "initial.png" });
  expect(onValueChange).not.toHaveBeenCalled();
  await page.getByRole("textbox", { name: "Image" }).fill("https://example.com/image.png");
  const unsubscribe = radEventListeners(
    document,
    { reset: (event) => event.preventDefault() },
    { once: true },
  );
  onTestFinished(unsubscribe);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Image" }))
    .toHaveValue("https://example.com/image.png");
  const changes = onValueChange.mock.calls.length;
  await page.getByRole("button", { name: "Reset" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Image" }))
    .toHaveValue("https://example.com/image.png");
  expect(onValueChange).toHaveBeenCalledTimes(changes);
  expect(new FormData(form).getAll("image")).toEqual(["https://example.com/image.png"]);
});

test("a disabled fieldset disables both choices and omits the value", async () => {
  await page.render(
    <form>
      <fieldset disabled>
        <legend>Image details</legend>
        <FileOrUrlInput label="Image" name="image" value={null} onValueChange={() => {}} />
      </fieldset>
    </form>,
  );
  await expect.element(page.getByRole("button", { name: "URL" })).toBeDisabled();
  await expect.element(page.getByRole("button", { name: "Image" })).toBeDisabled();
  const form = document.querySelector("form");
  if (!form) throw new Error("Expected form");
  expect(new FormData(form).has("image")).toBe(false);
});
