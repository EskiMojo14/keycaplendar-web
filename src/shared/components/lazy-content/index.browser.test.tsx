import { Activity, useState } from "react";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { lazyModule } from "#/shared/lib/loading/lazy-module";
import type { LazyModule } from "#/shared/lib/loading/lazy-module";

import { LazyContent } from ".";
import * as copy from "./copy";

function HiddenSheet({ module }: { module: LazyModule<string> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Activity mode={open ? "visible" : "hidden"}>
        <LazyContent module={module}>{(text) => <p>{text}</p>}</LazyContent>
      </Activity>
    </>
  );
}

// Not a story: Storybook wraps clicks in a synchronous `act`, after which React never retries
// content that suspended while being revealed.
test("content that failed to load while hidden loads again when revealed", async () => {
  const importControls = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("The connection dropped"))
    .mockResolvedValue("Loaded controls");

  await page.render(<HiddenSheet module={lazyModule(importControls)} />);
  await expect.element(page.getByText(copy.error)).toBeInTheDocument();
  await expect.element(page.getByText(copy.error)).not.toBeVisible();
  expect(importControls).toHaveBeenCalledOnce();

  await page.getByRole("button", { name: "Open" }).click();
  await expect.element(page.getByText("Loaded controls")).toBeVisible();
  await expect.element(page.getByText(copy.error)).not.toBeInTheDocument();
});

test("content that loads while hidden reports no errors", async () => {
  using consoleError = vi.spyOn(console, "error");
  const { promise, resolve } = Promise.withResolvers<string>();

  await page.render(<HiddenSheet module={lazyModule(() => promise)} />);
  await expect.element(page.getByText("Loaded controls")).not.toBeInTheDocument();
  resolve("Loaded controls");
  await expect.element(page.getByText("Loaded controls")).toBeInTheDocument();
  expect(consoleError).not.toHaveBeenCalled();
});

function Popover({ module }: { module: LazyModule<string> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && <LazyContent module={module}>{(text) => <p>{text}</p>}</LazyContent>}
    </>
  );
}

test("preloaded content opens without showing progress", async () => {
  const module = lazyModule(async () => "Loaded controls");
  await module.preload();
  await page.render(<Popover module={module} />);

  const progressShown = vi.fn<() => void>();
  const observer = new MutationObserver(() => {
    if (page.getByRole("progressbar").query()) progressShown();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  onTestFinished(() => observer.disconnect());

  await page.getByRole("button", { name: "Open" }).click();
  await expect.element(page.getByText("Loaded controls")).toBeVisible();
  expect(progressShown).not.toHaveBeenCalled();
});
