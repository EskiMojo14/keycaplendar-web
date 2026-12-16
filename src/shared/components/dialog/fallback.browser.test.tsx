import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Dialog, DialogContent, type DialogProps } from ".";

test("waits for exit animations before closing when top-layer exit is unsupported", async () => {
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const onClose = vi.fn<NonNullable<DialogProps["onClose"]>>();
  const result = await page.render(
    <Dialog open aria-label="Fallback dialog" onClose={onClose}>
      {({ close }) => (
        <DialogContent title="Fallback dialog">
          <button onClick={() => close("done")}>Close</button>
        </DialogContent>
      )}
    </Dialog>,
  );

  const dialogElement = result.getByRole("alertdialog", { name: "Fallback dialog" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  const exitAnimation = dialog.animate([], { duration: 10_000 });

  await result.getByRole("button", { name: "Close" }).click();
  expect(supports).toHaveBeenCalled();
  expect(dialog.open).toBe(true);
  expect(onClose).not.toHaveBeenCalled();

  exitAnimation.finish();
  await expect.element(dialog).not.toHaveAttribute("open");
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(onClose).toHaveBeenCalledExactlyOnceWith(expect.anything());
});

test("cancels a pending exit when the controlled dialog reopens", async () => {
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const result = await page.render(
    <Dialog open aria-label="Reopening dialog">
      <DialogContent title="Reopening dialog">Content</DialogContent>
    </Dialog>,
  );
  const dialogElement = result.getByRole("alertdialog", { name: "Reopening dialog" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  const exitAnimation = dialog.animate([], { duration: 10_000 });

  await result.rerender(
    <Dialog open={false} aria-label="Reopening dialog">
      <DialogContent title="Reopening dialog">Content</DialogContent>
    </Dialog>,
  );
  expect(dialog.hasAttribute("data-closing")).toBe(true);

  await result.rerender(
    <Dialog open aria-label="Reopening dialog">
      <DialogContent title="Reopening dialog">Content</DialogContent>
    </Dialog>,
  );
  await expect.element(dialog).toBeVisible();
  expect(dialog.hasAttribute("data-closing")).toBe(false);
  expect(supports).toHaveBeenCalled();

  exitAnimation.cancel();
});

test("does not wait for an infinite content animation before closing", async () => {
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const result = await page.render(
    <Dialog open aria-label="Looping dialog">
      {({ close }) => (
        <DialogContent title="Looping dialog">
          <button onClick={() => close()}>Close</button>
        </DialogContent>
      )}
    </Dialog>,
  );
  const dialogElement = result.getByRole("alertdialog", { name: "Looping dialog" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  const loadingAnimation = dialog.animate([], { duration: 1000, iterations: Infinity });

  await result.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).not.toHaveAttribute("open");
  expect(supports).toHaveBeenCalled();

  loadingAnimation.cancel();
});

test("fallback light dismissal requires the press and release to be outside", async () => {
  const nativeHas = Reflect.has;
  using has = vi.spyOn(Reflect, "has").mockImplementation((target, property) => {
    if (target instanceof HTMLDialogElement && property === "closedBy") return false;
    return nativeHas(target, property);
  });
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const result = await page.render(
    <Dialog open aria-label="Backdrop dismissal">
      <DialogContent title="Backdrop dismissal">Content</DialogContent>
    </Dialog>,
  );
  const dialogElement = result.getByRole("alertdialog", { name: "Backdrop dismissal" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  const bounds = dialog.getBoundingClientRect();
  const inside = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
  const outside = { x: bounds.left - 10, y: bounds.top - 10 };
  function pointerEvent(type: "pointerdown" | "pointerup", point: typeof inside) {
    return new PointerEvent(type, {
      bubbles: true,
      button: 0,
      isPrimary: true,
      pointerId: 1,
      clientX: point.x,
      clientY: point.y,
    });
  }

  dialog.dispatchEvent(pointerEvent("pointerdown", inside));
  dialog.dispatchEvent(pointerEvent("pointerup", outside));
  expect(dialog.open).toBe(true);

  dialog.dispatchEvent(pointerEvent("pointerdown", outside));
  dialog.dispatchEvent(pointerEvent("pointerup", outside));
  await expect.element(dialog).not.toHaveAttribute("open");
  expect(has).toHaveBeenCalled();
  expect(supports).toHaveBeenCalled();
});

test("Escape uses the close-animation fallback when top-layer exit is unsupported", async () => {
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const onClose = vi.fn<NonNullable<DialogProps["onClose"]>>();
  const result = await page.render(
    <Dialog open aria-label="Escape fallback" onClose={onClose}>
      <DialogContent title="Escape fallback">Content</DialogContent>
    </Dialog>,
  );
  const dialogElement = result.getByRole("alertdialog", { name: "Escape fallback" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  const exitAnimation = dialog.animate([], { duration: 10_000 });

  await userEvent.keyboard("{Escape}");
  expect(dialog.open).toBe(true);
  expect(onClose).not.toHaveBeenCalled();

  exitAnimation.finish();
  await expect.element(dialog).not.toHaveAttribute("open");
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(onClose).toHaveBeenCalledExactlyOnceWith(expect.anything());
  expect(supports).toHaveBeenCalled();
});

test("requestClose dispatches cancel and preserves its return value without native support", async () => {
  using supports = vi.spyOn(CSS, "supports").mockReturnValue(false);
  const onCancel = vi.fn<NonNullable<DialogProps["onCancel"]>>();
  const onClose = vi.fn<(returnValue: string) => void>();
  const result = await page.render(
    <Dialog
      open
      closedby="none"
      onCancel={onCancel}
      onClose={(event) => onClose(event.currentTarget.returnValue)}
    >
      {({ requestClose }) => (
        <DialogContent title="Requested dismissal">
          <button onClick={() => requestClose("requested")}>Request close</button>
        </DialogContent>
      )}
    </Dialog>,
  );
  const dialogElement = result.getByRole("alertdialog", { name: "Requested dismissal" }).element();

  if (!(dialogElement instanceof HTMLDialogElement)) {
    throw new Error("Expected a native dialog element.");
  }

  const dialog = dialogElement;
  Object.defineProperty(dialog, "requestClose", { value: undefined });
  const exitAnimation = dialog.animate([], { duration: 10_000 });

  await result.getByRole("button", { name: "Request close" }).click();
  expect(onCancel).toHaveBeenCalledExactlyOnceWith(expect.anything());
  expect(dialog.open).toBe(true);
  expect(onClose).not.toHaveBeenCalled();

  exitAnimation.finish();
  await expect.element(dialog).not.toHaveAttribute("open");
  await expect.poll(() => onClose.mock.calls.length).toBe(1);
  expect(onClose).toHaveBeenCalledExactlyOnceWith("requested");
  expect(supports).toHaveBeenCalled();
});
