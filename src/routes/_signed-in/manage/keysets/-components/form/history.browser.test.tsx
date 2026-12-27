import * as f from "@formisch/react";
import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";

import { useKeysetHistory } from "./history";

function Form() {
  const [reading, setReading] = useState("");
  const form = f.useForm({
    schema: keysetFormSchema,
    initialInput: {
      supplemental_images: ["https://example.com/first", "https://example.com/second"],
    },
  });
  const history = useKeysetHistory(form);
  const rows = f.useFieldArray(form, { path: ["supplemental_images"] });
  const imagesField = f.useField(form, { path: ["supplemental_images"] });
  return (
    <>
      <p>{reading}</p>
      <ol aria-label="Images">
        {rows.items.map((id, index) => (
          <li key={id}>{JSON.stringify(imagesField.input?.[index])}</li>
        ))}
      </ol>
      <button
        onClick={() => {
          const images = f.getInput(form, { path: ["supplemental_images"] }) ?? [];
          const names = images.map((image) =>
            typeof image === "string" ? image : (image?.name ?? ""),
          );
          setReading(`${f.isDirty(form) ? "Changed" : "Unchanged"}: ${names.join(", ")}`);
        }}
      >
        Inspect
      </button>
      <button
        onClick={() =>
          f.setInput(form, {
            path: ["supplemental_images", 0],
            input: "https://example.com/edited",
          })
        }
      >
        Edit first
      </button>
      <button onClick={() => f.remove(form, { path: ["supplemental_images"], at: 0 })}>
        Remove first
      </button>
      <button
        onClick={() =>
          f.move(form, { path: ["supplemental_images"], from: 0, to: rows.items.length - 1 })
        }
      >
        Move first to end
      </button>
      <button
        onClick={() =>
          f.insert(form, {
            path: ["supplemental_images"],
            initialInput: "https://example.com/added",
          })
        }
      >
        Add
      </button>
      <button disabled={!history.canUndo} onClick={history.undo}>
        Undo
      </button>
      <button disabled={!history.canRedo} onClick={history.redo}>
        Redo
      </button>
    </>
  );
}

function Sessions() {
  const [session, setSession] = useState(0);
  return (
    <>
      <button onClick={() => setSession(session + 1)}>Open another form</button>
      <Form key={session} />
    </>
  );
}

test("undoing array edits restores their values and the original dirty baseline", async () => {
  await page.renderWithProviders(<Form />);
  await page.getByRole("button", { name: "Edit first" }).click();
  await page.getByRole("button", { name: "Remove first" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect.element(page.getByText("Changed: https://example.com/second")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect
    .element(page.getByText("Changed: https://example.com/edited, https://example.com/second"))
    .toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect
    .element(page.getByText("Unchanged: https://example.com/first, https://example.com/second"))
    .toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect
    .element(page.getByText("Changed: https://example.com/edited, https://example.com/second"))
    .toBeVisible();
});

test("undo and redo keep each image in its own row", async () => {
  await page.renderWithProviders(<Form />);
  const firstUrl = "https://example.com/first";
  const secondUrl = "https://example.com/second";
  const list = page.getByRole("list", { name: "Images" });
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  const first = list.getByText(JSON.stringify(firstUrl)).element();
  const added = "https://example.com/added";
  const contents = () =>
    [...list.element().children].map((row) => JSON.parse(row.textContent) as unknown);

  await page.getByRole("button", { name: "Add" }).click();
  await page.getByRole("button", { name: "Move first to end" }).click();
  await page.getByRole("button", { name: "Remove first" }).click();
  await expect.poll(contents).toEqual([added, firstUrl]);

  await undo.click();
  await expect.poll(contents).toEqual([secondUrl, added, firstUrl]);
  expect(list.element().lastElementChild).toBe(first);
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect.element(page.getByText(/^Changed: /)).toBeVisible();

  await undo.click();
  await expect.poll(contents).toEqual([firstUrl, secondUrl, added]);
  expect(list.element().firstElementChild).toBe(first);

  await undo.click();
  await expect.poll(contents).toEqual([firstUrl, secondUrl]);
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect.element(page.getByText(/^Unchanged: /)).toBeVisible();

  await redo.click();
  await redo.click();
  await expect.poll(contents).toEqual([secondUrl, added, firstUrl]);
  expect(list.element().lastElementChild).toBe(first);
});

test("history is scoped to the current form session", async () => {
  await page.renderWithProviders(<Sessions />);
  await page.getByRole("button", { name: "Edit first" }).click();
  await expect.element(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByRole("button", { name: "Open another form" }).click();
  await expect.element(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect
    .element(page.getByText("Unchanged: https://example.com/first, https://example.com/second"))
    .toBeVisible();
});
