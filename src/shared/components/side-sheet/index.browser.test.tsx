import { useState } from "react";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SideSheet } from ".";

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

function AnimatedExample() {
  const [open, setOpen] = useState(false);
  return (
    <div data-testid="scope" style={{ display: "flex", minHeight: "100vh" }}>
      <main style={{ flex: 1 }}>
        <button onClick={() => setOpen(true)}>Show details</button>
        <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {Array.from({ length: 12 }, (_, index) => (
            <li
              key={index}
              data-testid={`release-${index}`}
              style={{ blockSize: 300, viewTransitionName: `release-${index}` }}
            >
              Release {index + 1}
            </li>
          ))}
        </ol>
      </main>
      <SideSheet open={open} onOpenChange={setOpen} title="Details" animateLayout>
        <p>Supplementary content</p>
      </SideSheet>
    </div>
  );
}

test.runIf("startViewTransition" in Element.prototype)(
  "animates the standard sheet's layout, capturing visible elements and the next row",
  async () => {
    await page.viewport(1240, 800);
    const result = await page.render(<AnimatedExample />);
    const scope = result.getByTestId("scope").element();
    await result.getByRole("button", { name: "Show details" }).click();

    await expect.poll(() => scope.matches(":active-view-transition")).toBe(true);
    // 300px rows in an 800px viewport: rows 0–2 are visible and row 3 starts the next one.
    for (const index of [0, 1, 2, 3]) {
      expect(result.getByTestId(`release-${index}`).element()).not.toHaveAttribute(
        "data-side-sheet-offscreen",
      );
    }
    expect(result.getByTestId("release-4").element()).toHaveAttribute("data-side-sheet-offscreen");

    await expect.poll(() => scope.matches(":active-view-transition")).toBe(false);
    expect(scope.querySelector("[data-side-sheet-offscreen]")).toBeNull();
    await expect.element(result.getByRole("dialog", { name: "Details" })).toBeVisible();
  },
);
