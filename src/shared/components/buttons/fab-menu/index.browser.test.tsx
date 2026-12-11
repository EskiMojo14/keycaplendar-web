import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

import { FabMenu, FabMenuItem } from ".";

test("the phone FAB menu opens its actions and restores focus after selection", async () => {
  await page.viewport(375, 667);
  const action = vi.fn<() => void>();
  await page.render(
    <FabMenu
      aria-label="Create"
      icon={<MdSymbol>add</MdSymbol>}
      mobileMenu={<FabMenuItem onClick={action}>Create document</FabMenuItem>}
      webMenu={<MenuItem>Create web document</MenuItem>}
    />,
  );
  const trigger = page.getByRole("button", { name: "Create" });
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("menuitem", { name: "Create document" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(action).toHaveBeenCalledOnce();
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).not.toBeExpanded();
});

test("the wider layout uses its own menu and closes on Escape", async () => {
  await page.viewport(1024, 768);
  await page.render(
    <FabMenu
      aria-label="Create"
      icon={<MdSymbol>add</MdSymbol>}
      mobileMenu={<FabMenuItem>Create mobile document</FabMenuItem>}
      webMenu={<MenuItem>Create web document</MenuItem>}
    />,
  );
  const trigger = page.getByRole("button", { name: "Create" });
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Create web document" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).not.toBeExpanded();
});

test("the menu follows the navigation bar breakpoint and restores focus when it changes", async () => {
  await page.viewport(599, 768);
  await page.render(
    <FabMenu
      aria-label="Create"
      icon={<MdSymbol>add</MdSymbol>}
      mobileMenu={<FabMenuItem>Mobile document</FabMenuItem>}
      webMenu={<MenuItem>Web document</MenuItem>}
    />,
  );
  const trigger = page.getByRole("button", { name: "Create" });
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Mobile document" })).toHaveFocus();
  await page.viewport(600, 768);
  await expect.element(trigger).toBeExpanded();
  await expect.element(page.getByRole("menuitem", { name: "Mobile document" })).toBeVisible();
  await page.viewport(904, 768);
  await expect.element(trigger).toBeExpanded();
  await page.viewport(905, 768);
  await expect.element(trigger).not.toBeExpanded();
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Web document" })).toBeVisible();
  await page.viewport(904, 768);
  await expect.element(trigger).not.toBeExpanded();
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Mobile document" })).toBeVisible();
});

test("phone actions remain keyboard accessible on a short screen", async () => {
  await page.viewport(375, 300);
  const action = vi.fn<() => void>();
  await page.render(
    <div style={{ display: "grid", placeItems: "center", height: 300 }}>
      <FabMenu
        aria-label="Create"
        icon={<MdSymbol>add</MdSymbol>}
        mobileMenu={
          <>
            <FabMenuItem>Document</FabMenuItem>
            <FabMenuItem disabled>Folder</FabMenuItem>
            <FabMenuItem>Image</FabMenuItem>
            <FabMenuItem>Audio</FabMenuItem>
            <FabMenuItem>Video</FabMenuItem>
            <FabMenuItem onClick={action}>Link</FabMenuItem>
          </>
        }
        webMenu={<MenuItem>Document</MenuItem>}
      />
    </div>,
  );
  const trigger = page.getByRole("button", { name: "Create" });
  await trigger.click();
  const surface = page.getByRole("menu", { name: "Create" }).element().parentElement;
  if (!surface) throw new Error("Missing FAB menu surface");
  await expect
    .poll(() => {
      const menu = surface.getBoundingClientRect();
      const button = trigger.element().getBoundingClientRect();
      return menu.bottom <= button.top || menu.top >= button.bottom;
    })
    .toBe(true);
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(page.getByRole("menuitem", { name: "Folder" })).toHaveFocus();
  await userEvent.keyboard("l");
  await expect.element(page.getByRole("menuitem", { name: "Link" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(action).toHaveBeenCalledOnce();
});
