import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";

import { Dialog, DialogContent, type DialogProps } from "./index";

function DialogHarness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)}>Open dialog</button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        {({ close }) => (
          <DialogContent
            title="Dialog title"
            description="Dialog description"
            actions={
              <Button color="text" onClick={() => close()}>
                Done
              </Button>
            }
          >
            <p>Dialog content</p>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

test("opens as a modal alert, closes through its action, and reopens", async () => {
  const result = await page.render(<DialogHarness />);
  const trigger = result.getByRole("button", { name: "Open dialog" });

  await trigger.click();
  const dialog = result.getByRole("alertdialog", { name: "Dialog title" }).element();
  await expect.element(dialog).toBeVisible();
  expect(dialog.matches(":modal")).toBe(true);
  await expect.element(dialog).toHaveAccessibleDescription("Dialog description");
  await result.getByRole("button", { name: "Done" }).click();
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();

  await trigger.click();
  await expect.element(dialog).toBeVisible();
  expect(dialog.matches(":modal")).toBe(true);
});

test("Escape dismisses the modal and restores focus", async () => {
  const result = await page.render(<DialogHarness />);
  const trigger = result.getByRole("button", { name: "Open dialog" });

  await trigger.click();
  const dialog = result.getByRole("alertdialog", { name: "Dialog title" }).element();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(trigger).toHaveFocus();
});

test("keeps overflowing content scrollable without pushing the dialog offscreen", async () => {
  const result = await page.render(
    <Dialog open>
      <DialogContent title="Full-bleed content" fullBleed>
        <p>First release entry</p>
        {Array.from({ length: 50 }, (_, index) => (
          <p key={index}>Release entry {index + 1}</p>
        ))}
        <p>Last release entry</p>
      </DialogContent>
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Full-bleed content" }).element();
  const firstEntry = result.getByText("First release entry");
  const lastEntry = result.getByText("Last release entry");

  await expect.element(dialog).toBeVisible();
  await expect.element(firstEntry).toBeVisible();
  lastEntry.element().scrollIntoView({ block: "end" });
  await expect
    .poll(() => {
      const dialogBounds = dialog.getBoundingClientRect();
      const lastEntryBounds = lastEntry.element().getBoundingClientRect();

      return (
        lastEntryBounds.top >= dialogBounds.top && lastEntryBounds.bottom <= dialogBounds.bottom
      );
    })
    .toBe(true);
  const viewportHeight = dialog.ownerDocument.documentElement.clientHeight;

  expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(viewportHeight);
});

test("forwards the native close event and form return value", async () => {
  const onClose = vi.fn<(returnValue: string) => void>();
  const result = await page.render(
    <Dialog open onClose={(event) => onClose(event.currentTarget.returnValue)}>
      <DialogContent title="Confirm">
        <form method="dialog">
          <button value="confirm">Confirm</button>
        </form>
      </DialogContent>
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Confirm" }).element();

  await result.getByRole("button", { name: "Confirm" }).click();
  await expect.element(dialog).not.toBeVisible();
  expect(onClose).toHaveBeenCalledExactlyOnceWith("confirm");
});

test("prevents Escape when closedby=none and supports explicit close", async () => {
  const onClose = vi.fn<NonNullable<DialogProps["onClose"]>>();
  const result = await page.render(
    <Dialog open closedby="none" onClose={onClose}>
      <form method="dialog">
        <DialogContent title="Explicit dismissal">
          <button>Close explicitly</button>
        </DialogContent>
      </form>
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Explicit dismissal" }).element();

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();

  await result.getByRole("button", { name: "Close explicitly" }).click();
  await expect.element(dialog).not.toBeVisible();
  expect(onClose).toHaveBeenCalledExactlyOnceWith(expect.anything());
});

test("closedby=closerequest allows Escape dismissal", async () => {
  const onClose = vi.fn<NonNullable<DialogProps["onClose"]>>();
  const result = await page.render(
    <Dialog open closedby="closerequest" aria-label="Escape dismissal" onClose={onClose}>
      Content
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Escape dismissal" }).element();

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  expect(onClose).toHaveBeenCalledExactlyOnceWith(expect.anything());
});

test("requestClose can be cancelled before the dialog closes", async () => {
  const onCancel = vi.fn<NonNullable<DialogProps["onCancel"]>>((event) => event.preventDefault());
  const onClose = vi.fn<NonNullable<DialogProps["onClose"]>>();
  const result = await page.render(
    <Dialog open onCancel={onCancel} onClose={onClose}>
      {({ requestClose }) => (
        <DialogContent title="Guarded dialog">
          <button onClick={() => requestClose("cancel")}>Request close</button>
        </DialogContent>
      )}
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Guarded dialog" }).element();

  await result.getByRole("button", { name: "Request close" }).click();
  await expect.element(dialog).toBeVisible();
  expect(onCancel).toHaveBeenCalledExactlyOnceWith(expect.anything());
  expect(onClose).not.toHaveBeenCalled();
});

test("updates the accessible name and description when content changes", async () => {
  const result = await page.render(
    <Dialog open>
      <DialogContent title="Original title" description="Supporting text">
        Body
      </DialogContent>
    </Dialog>,
  );
  const dialog = result.getByRole("alertdialog", { name: "Original title" }).element();
  await expect.element(dialog).toHaveAccessibleDescription("Supporting text");

  await result.rerender(
    <Dialog open>
      <DialogContent title="Updated title">Body</DialogContent>
    </Dialog>,
  );
  await expect.element(dialog).toHaveAccessibleName("Updated title");
  await expect.element(dialog).not.toHaveAttribute("aria-describedby");
});
