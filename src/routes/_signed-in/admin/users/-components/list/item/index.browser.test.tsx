import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { List } from "#/shared/components/list";

import { AdminUserItem } from "./index";
import type { AdminUser, AdminUserDraft } from "./index";

const account: AdminUser = {
  id: "alex",
  name: "Alex Morgan",
  email: "alex@example.com",
  createdAt: null,
  lastSignInAt: null,
  isAdmin: false,
  isEditor: false,
  designerUsername: null,
};

interface ItemProps {
  user: AdminUser;
  draft: AdminUserDraft;
  onChange: (draft: AdminUserDraft) => void;
}

function Item({ user, draft, onChange }: ItemProps) {
  return (
    <List aria-label="Users">
      <AdminUserItem
        user={user}
        draft={draft}
        designers={[{ value: "helen", label: "Helen Roberts" }]}
        onChange={onChange}
        onDelete={() => {}}
      />
    </List>
  );
}

test("Escape dismisses editor confirmation opened from the keyboard without changing access", async () => {
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  await page.renderWithProviders(
    <Item user={account} draft={{ isEditor: false, designerUsername: null }} onChange={onChange} />,
  );
  const editorToggle = page.getByRole("button", { name: "Editor access for Alex Morgan" });
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(editorToggle).toHaveFocus();
  await expect.element(page.getByRole("tooltip")).toBeVisible();
  await userEvent.keyboard("{Enter}");
  const dialog = page
    .getByRole("alertdialog", { name: "Grant editor access to Alex Morgan?" })
    .element();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(editorToggle).toHaveFocus();
  expect(onChange).not.toHaveBeenCalled();
});

test("confirmation preserves designer changes made while it is open", async () => {
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  const result = await page.renderWithProviders(
    <Item user={account} draft={{ isEditor: false, designerUsername: null }} onChange={onChange} />,
  );
  await page.getByRole("button", { name: "Editor access for Alex Morgan" }).click();
  await expect
    .element(page.getByRole("alertdialog", { name: "Grant editor access to Alex Morgan?" }))
    .toBeVisible();
  await result.rerender(
    <Item
      user={account}
      draft={{ isEditor: false, designerUsername: "helen" }}
      onChange={onChange}
    />,
  );
  await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
  await expect
    .poll(() => onChange.mock.calls)
    .toEqual([[{ isEditor: true, designerUsername: "helen" }]]);
});

test("changing the represented user cancels the pending confirmation", async () => {
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  const result = await page.renderWithProviders(
    <Item user={account} draft={{ isEditor: false, designerUsername: null }} onChange={onChange} />,
  );
  await page.getByRole("button", { name: "Editor access for Alex Morgan" }).click();
  const dialog = page
    .getByRole("alertdialog", { name: "Grant editor access to Alex Morgan?" })
    .element();
  await expect.element(dialog).toBeVisible();
  await result.rerender(
    <Item
      user={{ ...account, id: "sam", name: "Sam Taylor" }}
      draft={{ isEditor: false, designerUsername: null }}
      onChange={onChange}
    />,
  );
  await expect.element(dialog).not.toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Editor access for Sam Taylor" }))
    .toBeVisible();
  expect(onChange).not.toHaveBeenCalled();
});
