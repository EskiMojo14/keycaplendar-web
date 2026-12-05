import { useState } from "react";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SideSheet } from "./index";

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <main>
        <button onClick={() => setOpen(true)}>Show details</button>
        <button>Page action</button>
      </main>
      <SideSheet open={open} onOpenChange={setOpen} title="Details">
        <label>
          Notes
          <input />
        </label>
      </SideSheet>
    </div>
  );
}

afterEach(async () => {
  await page.viewport(1280, 800);
});

test("keeps the page interactive beside the standard sheet", async () => {
  await page.viewport(1240, 800);
  const result = await page.render(<Example />);
  await result.getByRole("button", { name: "Show details" }).click();
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  expect(sheet.matches(":modal")).toBe(false);
  await result.getByRole("button", { name: "Page action" }).click();
  await expect.element(result.getByRole("button", { name: "Page action" })).toHaveFocus();
  await result.getByRole("button", { name: "Close" }).click();
  await expect.element(sheet).not.toBeVisible();
});

test("switches between standard and modal without losing content", async () => {
  await page.viewport(1240, 800);
  const result = await page.render(<Example />);
  await result.getByRole("button", { name: "Show details" }).click();
  const notes = result.getByRole("textbox", { name: "Notes" });
  await notes.fill("A saved draft");
  await page.viewport(1239, 800);
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  await expect.poll(() => sheet.matches(":modal")).toBe(true);
  await expect.element(notes).toHaveValue("A saved draft");
  await expect.element(notes).toHaveFocus();
  await page.viewport(1240, 800);
  await expect.poll(() => sheet.matches(":modal")).toBe(false);
  await expect.element(notes).toHaveValue("A saved draft");
  await expect.element(notes).toHaveFocus();
});

test("modal Escape closes the sheet and restores focus", async () => {
  await page.viewport(390, 800);
  const result = await page.render(<Example />);
  const trigger = result.getByRole("button", { name: "Show details" });
  await trigger.click();
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  expect(sheet.matches(":modal")).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.element(sheet).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

test("backdrop fallback dismisses only when both pointer events are outside", async () => {
  await page.viewport(390, 800);
  const nativeHas = Reflect.has;
  using has = vi.spyOn(Reflect, "has").mockImplementation((target, property) => {
    if (target instanceof HTMLDialogElement && property === "closedBy") return false;
    return nativeHas(target, property);
  });
  const result = await page.render(<Example />);
  await result.getByRole("button", { name: "Show details" }).click();
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  const bounds = sheet.getBoundingClientRect();
  const inside = { x: bounds.right - 20, y: 100 };
  const outside = { x: 10, y: 100 };

  function pointer(type: string, point: typeof inside) {
    sheet.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  }

  pointer("pointerdown", inside);
  pointer("pointerup", outside);
  await expect.element(sheet).toBeVisible();
  pointer("pointerdown", outside);
  pointer("pointerup", outside);
  await expect.element(sheet).not.toBeVisible();
  expect(has).toHaveBeenCalled();
});
