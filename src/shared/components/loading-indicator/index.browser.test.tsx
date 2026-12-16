import { loadingIndicatorShapes } from "@kyralabs/m3e-shapes";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { LoadingIndicator } from ".";

test("loading exposes a named indeterminate progressbar in both configurations", async () => {
  const result = await page.render(<LoadingIndicator label="Loading events" />);
  const progress = page.getByRole("progressbar", { name: "Loading events" });
  await expect.element(progress).toBeInTheDocument();
  await expect.element(progress).not.toHaveAttribute("value");
  await expect.element(progress).not.toHaveAttribute("aria-valuenow");

  await result.rerender(<LoadingIndicator label="Refreshing calendar" contained />);
  const refreshing = page.getByRole("progressbar", { name: "Refreshing calendar" });
  await expect.element(refreshing).toBeInTheDocument();
  await expect.element(refreshing).not.toHaveAttribute("value");
  await expect.element(page.getByRole("progressbar")).toHaveAccessibleName("Refreshing calendar");
});

test("loading does not add a keyboard stop or capture focus", async () => {
  await page.render(
    <>
      <button>Before loading</button>
      <LoadingIndicator label="Loading events" contained />
      <button>After loading</button>
    </>,
  );
  await page.getByRole("button", { name: "Before loading" }).click();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "After loading" })).toHaveFocus();
});

test("the loading animation handles a negative initial time and continues", async () => {
  const shapes = loadingIndicatorShapes(null, true, 38 / 48);
  using currentTime = vi.spyOn(Animation.prototype, "currentTime", "get").mockReturnValue(-1);
  using pathData = vi.spyOn(shapes, "pathData");

  await page.render(<LoadingIndicator label="Loading events" />);
  await vi.waitFor(() => {
    expect(pathData).toHaveBeenNthCalledWith(1, 0, expect.anything(), expect.anything());
  });

  currentTime.mockReturnValue(650);
  await vi.waitFor(() => {
    expect(pathData).toHaveBeenCalledWith(1, expect.anything(), expect.anything());
  });
});
