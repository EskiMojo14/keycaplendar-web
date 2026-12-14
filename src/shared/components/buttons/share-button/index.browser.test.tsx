import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import { mockShareSupport } from "#test/common/share-support";

import { ShareButton } from ".";

const url = "https://example.com/catalogue/lich";

async function renderShareButton() {
  await page.renderWithProviders(
    <>
      <ShareButton url={url} />
      <SnackbarHost />
    </>,
  );
}

test("native sharing receives the link from keyboard activation", async () => {
  const share = vi.fn<Navigator["share"]>().mockResolvedValue(undefined);
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(share, () => true));
  await renderShareButton();
  const button = page.getByRole("button", { name: "Share this link", exact: true });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  expect(share).toHaveBeenCalledWith({ url });
  await expect.element(button).not.toHaveAttribute("aria-disabled", "true");
});

test("unsupported native sharing shows Copy link and confirms a successful copy", async () => {
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(undefined, undefined));
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await renderShareButton();
  const button = page.getByRole("button", { name: "Copy link to clipboard", exact: true });
  await button.click();
  expect(write).toHaveBeenCalledWith(url);
  await expect.element(page.getByText("Link copied to clipboard.", { exact: true })).toBeVisible();
  await expect.element(button).not.toHaveAttribute("aria-disabled", "true");
});

test("an unshareable URL uses the copy-link fallback", async () => {
  const share = vi.fn<Navigator["share"]>().mockResolvedValue(undefined);
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(share, () => false));
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await renderShareButton();
  await page.getByRole("button", { name: "Copy link to clipboard" }).click();
  expect(share).not.toHaveBeenCalled();
  expect(write).toHaveBeenCalledWith(url);
});

test("cancelling native sharing neither copies the link nor shows an error", async () => {
  const share = vi
    .fn<Navigator["share"]>()
    .mockRejectedValue(new DOMException("Cancelled", "AbortError"));
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(share, () => true));
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  using log = vi.spyOn(console, "error");
  await renderShareButton();
  const button = page.getByRole("button", { name: "Share this link", exact: true });
  await button.click();
  await expect.element(button).not.toHaveAttribute("aria-disabled", "true");
  expect(write).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
  await expect
    .element(page.getByText("Could not share this link. Please try again.", { exact: true }))
    .not.toBeInTheDocument();
});

test("failed native sharing reports an error and allows another attempt", async () => {
  const share = vi.fn<Navigator["share"]>().mockRejectedValue(new Error("Sharing unavailable"));
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(share, () => true));
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  await renderShareButton();
  const button = page.getByRole("button", { name: "Share this link", exact: true });
  await button.click();
  await expect
    .element(page.getByText("Could not share this link. Please try again.", { exact: true }))
    .toBeVisible();
  expect(log).toHaveBeenCalled();
  await expect.element(button).not.toHaveAttribute("aria-disabled", "true");
});

test("failed clipboard writes show an error instead of confirming a copy", async () => {
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(undefined, undefined));
  using write = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockRejectedValue(new Error("Clipboard denied"));
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  await renderShareButton();
  await page.getByRole("button", { name: "Copy link to clipboard" }).click();
  await expect
    .element(page.getByText("Could not copy the link. Please try again.", { exact: true }))
    .toBeVisible();
  expect(write).toHaveBeenCalledWith(url);
  expect(log).toHaveBeenCalled();
  await expect.element(page.getByText("Link copied to clipboard.")).not.toBeInTheDocument();
});

test("supports explicitly choosing the tooltip as the accessible name", async () => {
  using cleanup = new DisposableStack();
  cleanup.use(mockShareSupport(undefined, undefined));
  const { rerender } = await page.renderWithProviders(
    <ShareButton url={url} tooltipAsLabel={false} />,
  );
  await expect
    .element(page.getByRole("button", { name: "Copy link to clipboard", exact: true }))
    .toBeVisible();

  await rerender(<ShareButton url={url} tooltipAsLabel />);
  await expect.element(page.getByRole("button", { name: "Copy link", exact: true })).toBeVisible();
});
