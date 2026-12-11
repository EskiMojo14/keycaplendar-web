import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { ColorField } from ".";

type FormEntries = Array<[string, FormDataEntryValue]>;

test("the colour field submits text drafts and native selections through an external form", async () => {
  const submitted = vi.fn<(entries: FormEntries) => void>();
  const changed = vi.fn<(value: string) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="colour-form"
        onSubmit={(event) => {
          event.preventDefault();
          submitted([...new FormData(event.currentTarget)]);
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <ColorField label="Hex colour" name="colour" form="colour-form" onValueChange={changed} />
    </>,
  );
  const field = page.getByRole("textbox", { name: "Hex colour" });
  const swatch = page.getByLabelText("Choose colour");
  await expect
    .element(swatch)
    .toHaveAccessibleDescription("No valid hex colour entered. The picker starts at black.");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenLastCalledWith([["colour", ""]]);

  await swatch.fill("#123456");
  await expect.element(field).toHaveValue("#123456");
  expect(changed).toHaveBeenLastCalledWith("#123456");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenLastCalledWith([["colour", "#123456"]]);

  await field.fill("#oops");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(field).toHaveValue("#oops");
  changed.mockClear();
  cancelReset = false;
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(field).toHaveValue("");
  expect(changed).not.toHaveBeenCalled();
});

test("disabled colour fields cannot be edited or submitted", async () => {
  const submitted = vi.fn<(entries: FormEntries) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted([...new FormData(event.currentTarget)]);
      }}
    >
      <ColorField label="Hex colour" name="colour" defaultValue="#123456" disabled />
      <button type="submit">Save</button>
    </form>,
  );
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toBeDisabled();
  await expect.element(page.getByLabelText("Choose colour")).toBeDisabled();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenCalledWith([]);
});

test("valid hex text normalizes on blur", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <>
      <ColorField label="Hex colour" onValueChange={changed} />
      <button type="button">Continue</button>
    </>,
  );
  const field = page.getByRole("textbox", { name: "Hex colour" });
  await field.fill("abc");
  await expect.element(field).toHaveValue("abc");
  expect(changed).toHaveBeenLastCalledWith("abc");

  await page.getByRole("button", { name: "Continue" }).click();
  await expect.element(field).toHaveValue("#aabbcc");
  expect(changed).toHaveBeenLastCalledWith("#aabbcc");
});
