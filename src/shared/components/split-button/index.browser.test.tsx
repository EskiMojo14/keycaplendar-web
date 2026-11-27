import { createRef } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MenuItem } from "#/shared/components/menu";

import { SplitButton } from "./index";
import type { SplitButtonProps } from "./index";

test("the leading action and dropdown remain independent and keyboard accessible", async () => {
  const send = vi.fn<() => void>();
  const schedule = vi.fn<() => void>();
  const leadingRef = createRef<HTMLButtonElement>();
  await page.render(
    <SplitButton
      ref={leadingRef}
      onClick={send}
      menuLabel="More send options"
      menu={<MenuItem onClick={schedule}>Schedule send</MenuItem>}
    >
      Send
    </SplitButton>,
  );
  const leading = page.getByRole("button", { name: "Send", exact: true });
  const trailing = page.getByRole("button", { name: "More send options" });
  expect(leadingRef.current).toBe(leading.element());
  await userEvent.tab();
  await expect.element(leading).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(send).toHaveBeenCalledOnce();
  await expect.element(trailing).toHaveAttribute("aria-expanded", "false");
  await userEvent.tab();
  await expect.element(trailing).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Schedule send" })).toHaveFocus();
  expect(send).toHaveBeenCalledOnce();
  await userEvent.keyboard("{Escape}");
  await expect.element(trailing).toHaveFocus();
  await trailing.click();
  await page.getByRole("menuitem", { name: "Schedule send" }).click();
  expect(schedule).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledOnce();
  await expect.element(trailing).toHaveAttribute("aria-expanded", "false");
});

test("disabling a split button closes its menu and blocks both actions", async () => {
  const send = vi.fn<() => void>();
  function renderButton(disabled: SplitButtonProps["disabled"], ariaDisabled?: boolean) {
    return (
      <SplitButton
        disabled={disabled}
        aria-disabled={ariaDisabled}
        onClick={send}
        menuLabel="More send options"
        menu={<MenuItem>Schedule send</MenuItem>}
      >
        Send
      </SplitButton>
    );
  }
  const { rerender } = await page.render(renderButton(false));
  const leading = page.getByRole("button", { name: "Send", exact: true });
  const trailing = page.getByRole("button", { name: "More send options" });
  await trailing.click();
  await expect.element(trailing).toHaveAttribute("aria-expanded", "true");
  await rerender(renderButton(true));
  await expect.element(trailing).toHaveAttribute("aria-expanded", "false");
  await expect.element(leading).toBeDisabled();
  await expect.element(trailing).toBeDisabled();
  await leading.click({ force: true });
  await trailing.click({ force: true });
  expect(send).not.toHaveBeenCalled();
  await rerender(renderButton(false, true));
  await leading.click({ force: true });
  await trailing.click({ force: true });
  expect(send).not.toHaveBeenCalled();
  await expect.element(trailing).toHaveAttribute("aria-expanded", "false");
});

test("only the leading submit button submits its surrounding form", async () => {
  const submitted = vi.fn<() => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted();
      }}
    >
      <SplitButton
        type="submit"
        menuLabel="More save options"
        menu={<MenuItem>Save a copy</MenuItem>}
      >
        Save
      </SplitButton>
    </form>,
  );
  await page.getByRole("button", { name: "More save options" }).click();
  await page.getByRole("menuitem", { name: "Save a copy" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenCalledOnce();
});

test("long labels fit a narrow layout without losing either action", async () => {
  await page.viewport(375, 667);
  const send = vi.fn<() => void>();
  await page.render(
    <div style={{ inlineSize: 240, margin: 16 }}>
      <SplitButton
        onClick={send}
        menuLabel="More send options"
        menu={<MenuItem>Schedule send</MenuItem>}
      >
        Send this message to everyone in the group
      </SplitButton>
    </div>,
  );
  const leading = page.getByRole("button", { name: "Send this message to everyone in the group" });
  const trailing = page.getByRole("button", { name: "More send options" });
  await leading.click();
  expect(send).toHaveBeenCalledOnce();
  await trailing.click();
  await expect.element(page.getByRole("menuitem", { name: "Schedule send" })).toBeVisible();
});
