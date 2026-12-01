import { renderToString } from "react-dom/server";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Avatar } from "./index";

test("shows the initial instead of the image before hydration", async () => {
  const markup = renderToString(<Avatar name="Alex Morgan" src="/logo192.png" />);
  await page.render(<div dangerouslySetInnerHTML={{ __html: markup }} />);

  await expect.element(page.getByText("A", { exact: true })).toBeVisible();
  await expect.element(page.getByAltText("")).not.toBeVisible();
});

test("shows the initial and exposes the full name when there is no image", async () => {
  const { rerender } = await page.render(<Avatar name="  alex Morgan" />);

  await expect.element(page.getByRole("img", { name: "alex Morgan" })).toBeVisible();
  await expect.element(page.getByText("A", { exact: true })).toBeVisible();

  await rerender(<Avatar name="👩🏽‍💻 Alex" />);

  await expect.element(page.getByText("👩🏽‍💻", { exact: true })).toBeVisible();
});

test("shows the initial for a broken image and loads a replacement", async () => {
  const { rerender } = await page.render(<Avatar name="Alex Morgan" src="/missing-avatar.png" />);

  await expect.element(page.getByText("A", { exact: true })).toBeVisible();
  await expect.element(page.getByRole("img", { name: "Alex Morgan" })).toBeVisible();

  await rerender(<Avatar name="Alex Morgan" src="/logo192.png" />);

  await expect.element(page.getByAltText("")).toBeVisible();
  await expect.element(page.getByText("A", { exact: true })).not.toBeInTheDocument();

  await rerender(<Avatar name="Sam Rivera" />);

  await expect.element(page.getByRole("img", { name: "Sam Rivera" })).toBeVisible();
  await expect.element(page.getByText("S", { exact: true })).toBeVisible();
});
