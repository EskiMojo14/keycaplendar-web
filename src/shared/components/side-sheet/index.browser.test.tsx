import { useState } from "react";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SideSheet } from ".";
import * as copy from "./copy";

function Example({ pane = false }: { pane?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <main className={pane ? "pane" : undefined}>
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
  await expect.element(result.getByRole("complementary", { name: "Details" })).toBeVisible();
  await result.getByRole("button", { name: "Page action" }).click();
  await expect.element(result.getByRole("button", { name: "Page action" })).toHaveFocus();
  await result.getByRole("button", { name: "Close" }).click();
  await expect.element(sheet).not.toBeVisible();
  await expect.element(result.getByRole("complementary")).not.toBeInTheDocument();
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

test("one Escape press closes the modal sheet and restores focus while a tooltip shows", async () => {
  await page.viewport(390, 800);
  const result = await page.render(<Example />);
  const trigger = result.getByRole("button", { name: "Show details" });
  await trigger.click();
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  expect(sheet.matches(":modal")).toBe(true);
  // Opening the sheet focuses its close button, which shows the button's tooltip.
  await expect.element(result.getByRole("tooltip", { name: copy.close })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(sheet).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

test("closing the modal sheet beside a pane never widens the page", async () => {
  // Panes start at 905px, where the sheet is still modal.
  await page.viewport(935, 800);
  const result = await page.render(<Example pane />);
  await result.getByRole("button", { name: "Show details" }).click();
  const sheet = result.getByRole("dialog", { name: "Details" }).element();
  await Promise.all(sheet.getAnimations().map(({ finished }) => finished));

  await result.getByRole("button", { name: copy.close }).click();
  // Mobile browsers zoom out to fit a page that becomes wider than the window.
  const widths: Array<number> = [];
  while (sheet.checkVisibility()) {
    widths.push(document.documentElement.scrollWidth);
    await new Promise(requestAnimationFrame);
  }
  expect(widths.length).toBeGreaterThan(1);
  expect(Math.max(...widths)).toBe(935);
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
      <main style={{ flex: 1, minInlineSize: 0 }}>
        <ol
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, 200px)",
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {Array.from({ length: 48 }, (_, index) => (
            <li
              key={index}
              data-testid={`release-${index}`}
              style={{ blockSize: 200, viewTransitionName: `release-${index}` }}
            >
              {index ? (
                `Release ${index + 1}`
              ) : (
                <button onClick={() => setOpen(true)}>Show details</button>
              )}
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

function range(from: number, to: number) {
  return Array.from({ length: to - from }, (_, index) => from + index);
}

function offscreenReleases(scope: Element) {
  return [...scope.querySelectorAll("[data-side-sheet-offscreen]")].map((element) =>
    Number(element.getAttribute("data-testid")?.replace("release-", "")),
  );
}

test.runIf("startViewTransition" in Element.prototype)(
  "animates the standard sheet's layout, capturing elements visible before or after it",
  async () => {
    // 200px rows in an 800px viewport: 4 rows of 6 columns, or of 4 beside the sheet.
    await page.viewport(1240, 800);
    const result = await page.render(<AnimatedExample />);
    const scope = result.getByTestId("scope").element();

    // Releases 16–23 move out of view as the columns narrow.
    await result.getByRole("button", { name: "Show details" }).click();
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(true);
    expect(offscreenReleases(scope)).toEqual(range(24, 48));
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(false);
    expect(offscreenReleases(scope)).toEqual([]);
    await expect.element(result.getByRole("dialog", { name: "Details" })).toBeVisible();

    // Releases 16–23 move into view from beyond the next row as the columns widen.
    await result.getByRole("button", { name: copy.close }).click();
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(true);
    expect(offscreenReleases(scope)).toEqual(range(24, 48));
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(false);
    await expect.element(result.getByRole("dialog", { name: "Details" })).not.toBeInTheDocument();
  },
);

test.runIf("startViewTransition" in Element.prototype)(
  "keeps the page's scroll position while the standard sheet's layout animates",
  async () => {
    await page.viewport(1240, 800);
    const result = await page.render(
      <div data-testid="scroller" style={{ blockSize: "100vh", overflow: "auto" }}>
        <AnimatedExample />
      </div>,
    );
    const scroller = result.getByTestId("scroller").element();
    const scope = result.getByTestId("scope").element();
    await result.getByRole("button", { name: "Show details" }).click();
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(false);

    // Snapshots scroll with the scope, so a changed position would move them all.
    scroller.scrollTop = 600;
    // The sheet isn't sticky here, so a pointer click would scroll its button into view first.
    result
      .getByRole("button", { name: copy.close })
      .element()
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(true);
    await expect.poll(() => scope.matches(":active-view-transition")).toBe(false);
    expect(scroller.scrollTop).toBe(600);
  },
);
