import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { CircularProgress, LinearProgress } from "./index";

test("circular progress switches between unknown and measured completion with a stable name", async () => {
  const result = await page.render(<CircularProgress label="Uploading calendar" />);
  const progress = page.getByRole("progressbar", { name: "Uploading calendar" });
  await expect.element(progress).not.toHaveAttribute("value");
  await result.rerender(<CircularProgress label="Uploading calendar" value={42} max={100} />);
  await expect.element(progress).toHaveAttribute("value", "42");
  await expect.element(progress).toHaveAttribute("max", "100");
  await result.rerender(<CircularProgress label="Uploading calendar" />);
  await expect.element(progress).not.toHaveAttribute("value");
});

test("linear progress switches between unknown and measured completion with a stable name", async () => {
  const result = await page.render(<LinearProgress label="Importing events" />);
  const progress = page.getByRole("progressbar", { name: "Importing events" });
  await expect.element(progress).not.toHaveAttribute("value");
  await result.rerender(<LinearProgress label="Importing events" value={3} max={5} />);
  await expect.element(progress).toHaveAttribute("value", "3");
  await expect.element(progress).toHaveAttribute("max", "5");
  await result.rerender(<LinearProgress label="Importing events" />);
  await expect.element(progress).not.toHaveAttribute("value");
});

test("both indicators expose completion clamped to the native progress range", async () => {
  const result = await page.render(
    <>
      <CircularProgress label="Upload" value={-1} max={100} />
      <LinearProgress label="Import" value={-1} max={5} />
    </>,
  );
  await expect
    .element(page.getByRole("progressbar", { name: "Upload" }))
    .toHaveAttribute("value", "0");
  await expect
    .element(page.getByRole("progressbar", { name: "Import" }))
    .toHaveAttribute("value", "0");
  await result.rerender(
    <>
      <CircularProgress label="Upload" value={120} max={100} />
      <LinearProgress label="Import" value={7} max={5} />
    </>,
  );
  await expect
    .element(page.getByRole("progressbar", { name: "Upload" }))
    .toHaveAttribute("value", "100");
  await expect
    .element(page.getByRole("progressbar", { name: "Import" }))
    .toHaveAttribute("value", "5");
});

test("wavy indicators retain their names and values as progress becomes known", async () => {
  const result = await page.render(
    <>
      <CircularProgress label="Uploading calendar" shape="wavy" track={false} />
      <LinearProgress label="Importing events" shape="wavy" />
    </>,
  );
  const circular = page.getByRole("progressbar", { name: "Uploading calendar" });
  const linear = page.getByRole("progressbar", { name: "Importing events" });
  await expect.element(circular).not.toHaveAttribute("value");
  await expect.element(linear).not.toHaveAttribute("value");

  await result.rerender(
    <>
      <CircularProgress label="Uploading calendar" shape="wavy" value={42} max={100} />
      <LinearProgress label="Importing events" shape="wavy" value={3} max={5} />
    </>,
  );
  await expect.element(circular).toHaveAttribute("value", "42");
  await expect.element(circular).toHaveAttribute("max", "100");
  await expect.element(linear).toHaveAttribute("value", "3");
  await expect.element(linear).toHaveAttribute("max", "5");

  await result.rerender(
    <>
      <CircularProgress label="Uploading calendar" shape="flat" value={100} max={100} />
      <LinearProgress label="Importing events" shape="flat" value={0} max={5} />
    </>,
  );
  await expect.element(circular).toHaveAttribute("value", "100");
  await expect.element(linear).toHaveAttribute("value", "0");
});
