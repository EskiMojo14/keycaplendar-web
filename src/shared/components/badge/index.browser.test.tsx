import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { Badge, BadgedBox } from "./index";

test("displays the exact count through 999, then switches to 999+", async () => {
  const result = await page.render(<Badge>{999}</Badge>);
  await expect.element(page.getByText("999", { exact: true })).toBeVisible();

  await result.rerender(<Badge>{1000}</Badge>);
  await expect.element(page.getByText("999+", { exact: true })).toBeVisible();
});

test("keeps the host name and focus while exposing the full count as its description", async () => {
  await page.render(
    <>
      <IconButton
        aria-label="Inbox"
        aria-describedby="unread-inbox"
        icon={
          <BadgedBox badge={<Badge>{1420}</Badge>}>
            <MdSymbol>mail</MdSymbol>
          </BadgedBox>
        }
      />
      <span id="unread-inbox" hidden>
        1,420 unread messages
      </span>
      <button type="button">Settings</button>
    </>,
  );

  const inbox = page.getByRole("button", { name: "Inbox", exact: true });
  await userEvent.tab();
  await expect.element(inbox).toHaveFocus();
  await expect.element(inbox).toHaveAccessibleDescription("1,420 unread messages");

  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Settings" })).toHaveFocus();
});
