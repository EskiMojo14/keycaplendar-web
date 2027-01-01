import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { List } from "#/shared/components/list";
import { imageUrlToSeedColor } from "#/shared/lib/palette/image-seed";

import { AdminUserItem } from ".";
import type { AdminUser, AdminUserDraft } from ".";

const account: AdminUser = {
  id: "alex",
  name: "Alex Morgan",
  email: "alex@example.com",
  createdAt: null,
  lastSignInAt: null,
  isAdmin: false,
  isEditor: false,
  designerUsername: null,
  hasCustomProfile: false,
};

test("derives an avatar seed from decoded image pixels", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable");
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 2, 2);
  const image = canvas.toDataURL();

  await expect(imageUrlToSeedColor(image)).resolves.toBe("#ff0000");
});

test("an avatar without a suitable image colour has no image seed", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable");
  context.fillStyle = "#808080";
  context.fillRect(0, 0, 2, 2);
  const image = canvas.toDataURL();

  await expect(imageUrlToSeedColor(image)).resolves.toBeNull();
});

interface ItemProps {
  user: AdminUser;
  draft: AdminUserDraft;
  onChange: (draft: AdminUserDraft) => void;
  isCurrentUser?: boolean;
  onAdminChange?: (isAdmin: boolean) => void;
  saving?: boolean;
}

function Item({
  user,
  draft,
  onChange,
  isCurrentUser,
  onAdminChange = () => {},
  saving,
}: ItemProps) {
  return (
    <List aria-label="Users">
      <AdminUserItem
        user={user}
        draft={draft}
        designers={[{ value: "helen", label: "Helen Roberts" }]}
        onChange={onChange}
        onAdminChange={onAdminChange}
        isCurrentUser={isCurrentUser}
        saving={saving}
        onDelete={() => {}}
        onResetProfile={() => {}}
      />
    </List>
  );
}

test("designer selection keeps focus and blocks changes while saving", async () => {
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  const draft = { isEditor: false, designerUsername: null };
  const result = await page.renderWithProviders(
    <Item user={account} draft={draft} onChange={onChange} />,
  );
  await page.getByText("Alex Morgan", { exact: true }).click();
  const designer = page.getByRole("combobox", { name: "Designer record" });
  await designer.click();
  await page.getByRole("option", { name: "Helen Roberts" }).click();
  expect(onChange).toHaveBeenCalledOnce();
  await result.rerender(
    <Item
      user={account}
      draft={{ ...draft, designerUsername: "helen" }}
      onChange={onChange}
      saving
    />,
  );
  await expect.element(designer).toHaveFocus();
  await expect.element(designer).toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(onChange).toHaveBeenCalledOnce();
});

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

test("a pending admin confirmation is cancelled when the item becomes the current user", async () => {
  const onAdminChange = vi.fn<(isAdmin: boolean) => void>();
  const draft = { isEditor: false, designerUsername: null };
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  const result = await page.renderWithProviders(
    <Item user={account} draft={draft} onChange={onChange} onAdminChange={onAdminChange} />,
  );
  await page.getByText("Alex Morgan", { exact: true }).click();
  await page.getByRole("button", { name: "Admin access for Alex Morgan" }).click();
  const dialog = page
    .getByRole("alertdialog", { name: "Grant admin access to Alex Morgan?" })
    .element();
  await expect.element(dialog).toBeVisible();
  await result.rerender(
    <Item
      user={account}
      draft={draft}
      onChange={onChange}
      onAdminChange={onAdminChange}
      isCurrentUser
    />,
  );
  await expect.element(dialog).not.toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Admin access for Alex Morgan" }))
    .toBeDisabled();
  expect(onAdminChange).not.toHaveBeenCalled();
});

test("repeated admin access presses ask for confirmation once", async () => {
  const onAdminChange = vi.fn<(isAdmin: boolean) => void>();
  await page.renderWithProviders(
    <Item
      user={account}
      draft={{ isEditor: false, designerUsername: null }}
      onChange={() => {}}
      onAdminChange={onAdminChange}
    />,
  );
  await page.getByText("Alex Morgan", { exact: true }).click();
  const toggle = page.getByRole("button", { name: "Admin access for Alex Morgan" });
  await expect.element(toggle).toBeVisible();
  const toggleElement = toggle.element();
  if (!(toggleElement instanceof HTMLElement)) throw new Error("Admin toggle is not HTML");
  toggleElement.click();
  toggleElement.click();
  const dialog = page.getByRole("alertdialog", { name: "Grant admin access to Alex Morgan?" });
  await expect.element(dialog).toBeVisible();
  const firstDialog = dialog.element();
  await page.getByRole("button", { name: "Grant admin access", exact: true }).click();
  // A queued prompt would replace the first dialog in the same commit that removes it.
  await expect.poll(() => firstDialog.isConnected).toBe(false);
  expect(page.getByRole("alertdialog", { includeHidden: true }).elements()).toHaveLength(0);
  expect(onAdminChange.mock.calls).toEqual([[true]]);

  await toggle.click();
  await expect.element(dialog).toBeVisible();
});

test("expanded controls keep focus when admin access changes", async () => {
  const draft = { isEditor: false, designerUsername: null };
  const onChange = vi.fn<(draft: AdminUserDraft) => void>();
  const result = await page.renderWithProviders(
    <Item user={{ ...account, isAdmin: true }} draft={draft} onChange={onChange} />,
  );
  const editorToggle = page.getByRole("button", { name: "Editor access for Alex Morgan" });
  await expect.element(editorToggle).toBeVisible();
  await expect.element(editorToggle).toBeDisabled();
  await expect.element(editorToggle).not.toBePressed();
  await page.getByText("Alex Morgan", { exact: true }).click();
  const designer = page.getByRole("combobox", { name: "Designer record" });
  await designer.click();
  await expect.element(designer).toHaveFocus();
  await result.rerender(<Item user={account} draft={draft} onChange={onChange} />);
  await expect.element(page.getByRole("combobox", { name: "Designer record" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(editorToggle).toBeEnabled();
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
