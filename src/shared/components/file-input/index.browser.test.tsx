import { createRef } from "react";
import type { ChangeEventHandler } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { FileInput } from ".";

test("the native picker supports required form submission and reset", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const onChange = vi.fn<ChangeEventHandler<HTMLInputElement>>();
  const inputRef = createRef<HTMLInputElement>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted(new FormData(event.currentTarget));
      }}
    >
      <FileInput label="Keyset image" name="image" required onChange={onChange} ref={inputRef} />
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>,
  );
  const input = page.getByRole("button", { name: "Keyset image" });
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(input).toHaveFocus();
  const file = new File(["image"], "keyset.png", { type: "image/png" });
  await userEvent.upload(input, file);
  expect(onChange).toHaveBeenCalledOnce();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("image")).toMatchObject({ name: "keyset.png" });
  await page.getByRole("button", { name: "Reset" }).click();
  expect(inputRef.current?.files).toHaveLength(0);
});

test("clicking the drop zone activates the native file picker", async () => {
  const onClick = vi.fn<React.MouseEventHandler<HTMLInputElement>>((event) =>
    event.preventDefault(),
  );
  await page.render(<FileInput label="Image" onClick={onClick} />);
  await page.getByText("Drag and drop a file here, or choose a file below.").click();
  expect(onClick).toHaveBeenCalledOnce();
});

test("dropping files updates the native input and form data", async () => {
  const onChange = vi.fn<ChangeEventHandler<HTMLInputElement>>();
  const inputRef = createRef<HTMLInputElement>();
  await page.render(
    <form>
      <FileInput label="Images" name="images" multiple onChange={onChange} ref={inputRef} />
    </form>,
  );
  const input = inputRef.current;
  if (!input?.form) throw new Error("Expected a file input in a form");
  const zone = page.getByText("Drag and drop files here, or choose files below.").element();
  const transfer = new DataTransfer();
  transfer.items.add(new File(["one"], "one.png", { type: "image/png" }));
  transfer.items.add(new File(["two"], "two.png", { type: "image/png" }));
  zone.dispatchEvent(
    new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );
  expect(onChange).toHaveBeenCalledOnce();
  expect(Array.from(input.files ?? [], (file) => file.name)).toEqual(["one.png", "two.png"]);
  const data = new FormData(input.form);
  expect(data.getAll("images").map((file) => (file instanceof File ? file.name : file))).toEqual([
    "one.png",
    "two.png",
  ]);
});

test("a single-file field rejects several dropped files and keeps its selection", async () => {
  const onChange = vi.fn<ChangeEventHandler<HTMLInputElement>>();
  const inputRef = createRef<HTMLInputElement>();
  await page.render(<FileInput label="Image" onChange={onChange} ref={inputRef} />);
  const input = page.getByLabelText("Image");
  await userEvent.upload(input, new File(["old"], "old.png"));
  const zone = page.getByText("Drag and drop a file here, or choose a file below.").element();
  const transfer = new DataTransfer();
  transfer.items.add(new File(["one"], "one.png"));
  transfer.items.add(new File(["two"], "two.png"));
  zone.dispatchEvent(
    new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );
  await expect.element(page.getByText("Choose one file at a time.")).toBeVisible();
  await expect.element(input).toHaveAttribute("aria-invalid", "true");
  expect(inputRef.current?.files?.[0]?.name).toBe("old.png");
  expect(onChange).toHaveBeenCalledOnce();
});

test("disabled fields do not accept dropped files", async () => {
  const onChange = vi.fn<ChangeEventHandler<HTMLInputElement>>();
  const inputRef = createRef<HTMLInputElement>();
  await page.render(<FileInput label="Image" disabled onChange={onChange} ref={inputRef} />);
  const zone = page.getByText("Drag and drop a file here, or choose a file below.").element();
  const transfer = new DataTransfer();
  transfer.items.add(new File(["image"], "image.png"));
  zone.dispatchEvent(
    new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );
  expect(inputRef.current?.files).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test("a native reset clears drop feedback", async () => {
  await page.render(
    <form>
      <FileInput label="Image" />
      <button type="reset">Reset</button>
    </form>,
  );
  const zone = page.getByText("Drag and drop a file here, or choose a file below.").element();
  const transfer = new DataTransfer();
  transfer.items.add(new File(["a"], "a.png"));
  transfer.items.add(new File(["b"], "b.png"));
  zone.dispatchEvent(
    new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );
  await expect.element(page.getByText("Choose one file at a time.")).toBeVisible();

  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(page.getByText("Choose one file at a time.")).not.toBeInTheDocument();
});
