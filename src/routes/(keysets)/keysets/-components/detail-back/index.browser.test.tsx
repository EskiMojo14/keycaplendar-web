import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { Lightbox } from "#/shared/components/lightbox";
import { Menu, MenuItem } from "#/shared/components/menu";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";

import { DetailBack } from ".";
import { useEscapeBack } from "./use-escape-back";

const menu = (
  <Menu trigger={(props) => <Button {...props}>Actions</Button>}>
    <MenuItem>Copy</MenuItem>
  </Menu>
);

function Details() {
  useEscapeBack();
  const [open, setOpen] = useState(false);
  return (
    <>
      <DetailBack />
      <h1>Details</h1>
      <input aria-label="Notes" />
      {menu}
      <button onClick={() => setOpen(true)}>Open image</button>
      <Lightbox
        open={open}
        onClose={() => setOpen(false)}
        images={[{ title: "KAT Lich", src: katLichThumbnail, alt: "KAT Lich keycaps" }]}
        index={0}
        onIndexChange={() => {}}
      />
    </>
  );
}

async function renderDetails() {
  const root = createRootRoute({ component: Outlet });
  const results = createRoute({
    getParentRoute: () => root,
    path: "/search",
    component: () => <h1>Results</h1>,
  });
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/keysets/$id",
    component: Details,
  });
  const router = createRouter({
    routeTree: root.addChildren([results, detail]),
    history: createMemoryHistory({ initialEntries: ["/search"] }),
  });
  await page.render(<RouterProvider router={router} />);
  router.history.push("/keysets/example");
  await expect.element(page.getByRole("heading", { name: "Details" })).toBeVisible();
}

const details = page.getByRole("heading", { name: "Details" });
const results = page.getByRole("heading", { name: "Results" });

test("Escape closes a lightbox before a second press goes back", async () => {
  await renderDetails();
  const trigger = page.getByRole("button", { name: "Open image" });
  await trigger.click();
  await expect.element(page.getByRole("dialog", { name: "KAT Lich" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(details).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(results).toBeVisible();
});

test("Escape closes a menu before a second press goes back", async () => {
  await renderDetails();
  const trigger = page.getByRole("button", { name: "Actions" });
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(details).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(results).toBeVisible();
});

test("Escape closes a tooltip before a second press goes back", async () => {
  await renderDetails();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Go back" })).toHaveFocus();
  const tooltip = page.getByRole("tooltip", { name: "Go back" });
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(details).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(results).toBeVisible();
});

test("Escape in a text field stays on the page", async () => {
  await renderDetails();
  const field = page.getByRole("textbox", { name: "Notes" });
  await field.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(field).toHaveFocus();
  field.element().blur();
  await userEvent.keyboard("{Escape}");
  await expect.element(results).toBeVisible();
});
