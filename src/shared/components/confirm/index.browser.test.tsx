import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ConfirmProvider } from ".";
import { useConfirm } from "./context";

interface CallerProps {
  onResult: (confirmed: boolean) => void;
  signal?: AbortSignal;
}

function Caller({ onResult, signal }: CallerProps) {
  const confirm = useConfirm();
  return (
    <button
      onClick={() => {
        void confirm({
          title: "Remove this item?",
          description: "The item will be removed.",
          confirmLabel: "Remove",
          signal,
        }).then(onResult);
      }}
    >
      Open confirmation
    </button>
  );
}

interface QueueCallerProps {
  onFirst: (confirmed: boolean) => void;
  onSecond: (confirmed: boolean) => void;
  firstSignal?: AbortSignal;
  secondSignal?: AbortSignal;
}

function QueueCaller({ onFirst, onSecond, firstSignal, secondSignal }: QueueCallerProps) {
  const confirm = useConfirm();
  return (
    <button
      onClick={() => {
        void confirm({
          title: "First confirmation",
          description: "First action.",
          confirmLabel: "Confirm first",
          signal: firstSignal,
        }).then(onFirst);
        void confirm({
          title: "Second confirmation",
          description: "Second action.",
          confirmLabel: "Confirm second",
          signal: secondSignal,
        }).then(onSecond);
      }}
    >
      Queue confirmations
    </button>
  );
}

test("queues confirmations and resolves each with its own decision", async () => {
  const onFirst = vi.fn<(confirmed: boolean) => void>();
  const onSecond = vi.fn<(confirmed: boolean) => void>();
  await page.render(
    <ConfirmProvider>
      <QueueCaller onFirst={onFirst} onSecond={onSecond} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Queue confirmations" }).click();
  await expect.element(page.getByRole("alertdialog", { name: "First confirmation" })).toBeVisible();
  expect(onFirst).not.toHaveBeenCalled();
  expect(onSecond).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Cancel" }).click();
  await vi.waitFor(() => {
    expect(onFirst).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect
    .element(page.getByRole("alertdialog", { name: "Second confirmation" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Confirm second" }).click();
  await vi.waitFor(() => {
    expect(onSecond).toHaveBeenCalledExactlyOnceWith(true);
  });
  expect(onFirst).toHaveBeenCalledOnce();
  expect(onSecond).toHaveBeenCalledOnce();
});

test("unmounting a caller cancels its open confirmation and restores the page", async () => {
  const onResult = vi.fn<(confirmed: boolean) => void>();
  const result = await page.render(
    <ConfirmProvider>
      <Caller onResult={onResult} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Open confirmation" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove this item?" }).element();
  await expect.element(dialog).toBeVisible();
  await result.rerender(
    <ConfirmProvider>
      <button>Other action</button>
    </ConfirmProvider>,
  );
  await vi.waitFor(() => {
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect.element(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Other action" }).click();
});

test("aborting a queued request skips it without dismissing the active confirmation", async () => {
  const onFirst = vi.fn<(confirmed: boolean) => void>();
  const onSecond = vi.fn<(confirmed: boolean) => void>();
  const controller = new AbortController();
  await page.render(
    <ConfirmProvider>
      <QueueCaller onFirst={onFirst} onSecond={onSecond} secondSignal={controller.signal} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Queue confirmations" }).click();
  const first = page.getByRole("alertdialog", { name: "First confirmation" }).element();
  await expect.element(first).toBeVisible();
  controller.abort();
  await vi.waitFor(() => {
    expect(onSecond).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect.element(first).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => {
    expect(onFirst).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect.element(first).not.toBeVisible();
  expect(onSecond).toHaveBeenCalledOnce();
});

test("aborting an open request resolves it as cancelled", async () => {
  const onResult = vi.fn<(confirmed: boolean) => void>();
  const controller = new AbortController();
  await page.render(
    <ConfirmProvider>
      <Caller onResult={onResult} signal={controller.signal} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Open confirmation" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove this item?" }).element();
  await expect.element(dialog).toBeVisible();
  controller.abort();
  await vi.waitFor(() => {
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect.element(dialog).not.toBeVisible();
  expect(onResult).toHaveBeenCalledOnce();
});

test("aborting an active request advances to the next confirmation", async () => {
  const onFirst = vi.fn<(confirmed: boolean) => void>();
  const onSecond = vi.fn<(confirmed: boolean) => void>();
  const controller = new AbortController();
  await page.render(
    <ConfirmProvider>
      <QueueCaller onFirst={onFirst} onSecond={onSecond} firstSignal={controller.signal} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Queue confirmations" }).click();
  await expect.element(page.getByRole("alertdialog", { name: "First confirmation" })).toBeVisible();
  controller.abort();
  await vi.waitFor(() => {
    expect(onFirst).toHaveBeenCalledExactlyOnceWith(false);
  });
  await expect
    .element(page.getByRole("alertdialog", { name: "Second confirmation" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Confirm second" }).click();
  await vi.waitFor(() => {
    expect(onSecond).toHaveBeenCalledExactlyOnceWith(true);
  });
});

test("unmounting the provider settles every pending confirmation", async () => {
  const onFirst = vi.fn<(confirmed: boolean) => void>();
  const onSecond = vi.fn<(confirmed: boolean) => void>();
  const result = await page.render(
    <ConfirmProvider>
      <QueueCaller onFirst={onFirst} onSecond={onSecond} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Queue confirmations" }).click();
  await expect.element(page.getByRole("alertdialog", { name: "First confirmation" })).toBeVisible();
  await result.rerender(<p>Provider removed</p>);
  await vi.waitFor(() => {
    expect(onFirst).toHaveBeenCalledExactlyOnceWith(false);
  });
  await vi.waitFor(() => {
    expect(onSecond).toHaveBeenCalledExactlyOnceWith(false);
  });
  expect(onFirst).toHaveBeenCalledOnce();
  expect(onSecond).toHaveBeenCalledOnce();
});

test("clicking the backdrop does not dismiss the confirmation", async () => {
  const onResult = vi.fn<(confirmed: boolean) => void>();
  await page.render(
    <ConfirmProvider>
      <Caller onResult={onResult} />
    </ConfirmProvider>,
  );
  await page.getByRole("button", { name: "Open confirmation" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove this item?" });
  await expect.element(dialog).toBeVisible();
  await dialog.click({ position: { x: -10, y: -10 }, force: true });
  await expect.element(dialog).toBeVisible();
  expect(onResult).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => {
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
  });
});
