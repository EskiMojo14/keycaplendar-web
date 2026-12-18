import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { ConfirmProvider } from "#/shared/components/confirm";
import { List } from "#/shared/components/list";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import preview from "#storybook/preview";

import { AdminUserItem } from ".";
import type { AdminUser, AdminUserDraft } from ".";

import "./index.css";

const designers: ReadonlyArray<AutocompleteFieldOption> = [
  { value: "helen", label: "Helen Roberts" },
  { value: "sam", label: "Sam Taylor" },
];

const account: AdminUser = {
  id: "alex",
  name: "Alex Morgan",
  email: "alex@example.com",
  avatarColor: "blue",
  createdAt: "2025-03-10T12:30:00Z",
  lastSignInAt: "2026-04-15T10:15:00Z",
  isAdmin: false,
  isEditor: false,
  designerUsername: null,
  hasCustomProfile: false,
};

interface UserItemStoryProps {
  user: AdminUser;
  onChange: (draft: AdminUserDraft) => void;
  onAdminChange: (isAdmin: boolean) => void;
  onDelete: () => void;
  onResetProfile: () => void;
  isCurrentUser?: boolean;
  saving?: boolean;
  open?: boolean;
}

function UserItemStory({
  user,
  onChange,
  onAdminChange,
  onDelete,
  onResetProfile,
  isCurrentUser,
  saving,
  open,
}: UserItemStoryProps) {
  const [isAdmin, setIsAdmin] = useState(user.isAdmin);
  const [hasCustomProfile, setHasCustomProfile] = useState(user.hasCustomProfile);
  const [draft, setDraft] = useState<AdminUserDraft>({
    isEditor: user.isEditor,
    designerUsername: user.designerUsername,
  });

  return (
    <ConfirmProvider>
      <List aria-label="Users" style={{ inlineSize: "min(400px, calc(100vw - 48px))" }}>
        <AdminUserItem
          user={{ ...user, isAdmin, hasCustomProfile }}
          isCurrentUser={isCurrentUser}
          draft={draft}
          designers={designers}
          onChange={(nextDraft) => {
            setDraft(nextDraft);
            onChange(nextDraft);
          }}
          onAdminChange={(nextIsAdmin) => {
            setIsAdmin(nextIsAdmin);
            onAdminChange(nextIsAdmin);
          }}
          saving={saving}
          onDelete={onDelete}
          onResetProfile={() => {
            setHasCustomProfile(false);
            onResetProfile();
          }}
          open={open}
        />
      </List>
    </ConfirmProvider>
  );
}

const meta = preview.meta({
  title: "Features/Admin/User/List/Item",
  component: UserItemStory,
  args: {
    user: account,
    onChange: fn(),
    onAdminChange: fn(),
    onDelete: fn(),
    onResetProfile: fn(),
  },
  parameters: { controls: { disable: true } },
});

export const User = meta.story({});

export const AvatarImage = meta.story({
  args: { user: { ...account, avatarUrl: "/eskimojo.jpeg" }, open: true },
});

export const AvatarColour = meta.story({
  args: { user: { ...account, avatarColor: "deep-orange" }, open: true },
});

export const DefaultPalette = meta.story({
  args: { user: { ...account, avatarColor: undefined }, open: true },
});

export const ResetProfile = meta.story({
  args: {
    user: { ...account, name: "Custom Name", avatarUrl: "/eskimojo.jpeg", hasCustomProfile: true },
    open: true,
  },
  play: async ({ canvas, userEvent, args }) => {
    const reset = canvas.getByRole("button", { name: "Reset profile for Custom Name" });
    await userEvent.click(reset);
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Reset Custom Name's profile?" }),
      ).toBeVisible(),
    );
    await expect(args.onResetProfile).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Reset profile" }));
    await expect(args.onResetProfile).toHaveBeenCalledOnce();
    await expect(reset).toBeDisabled();
  },
});

export const ProviderProfile = meta.story({
  args: { open: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Reset profile for Alex Morgan" }),
    ).toBeDisabled();
  },
});

export const EmailOnly = meta.story({
  args: {
    user: {
      ...account,
      name: null,
    },
  },
  play: async ({ canvas, userEvent }) => {
    const email = "alex@example.com";
    await expect(canvas.getAllByText(email)).toHaveLength(1);
    await expect(canvas.queryByText("No email")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByText(email));
    await expect(canvas.getByText("Account created")).toBeVisible();
  },
});

export const Editing = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByText(/Last sign-in:/)).not.toBeInTheDocument();
    const editorToggle = canvas.getByRole("button", { name: "Editor access for Alex Morgan" });
    await expect(editorToggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.tab();
    await userEvent.tab();
    await expect(await canvas.findByRole("tooltip")).toHaveTextContent("Editor access");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(editorToggle);
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Grant editor access to Alex Morgan?" }),
      ).toBeVisible(),
    );
    await expect(args.onChange).not.toHaveBeenCalled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Grant editor access" }));
    await expect(editorToggle).toHaveAttribute("aria-pressed", "true");
    await expect(editorToggle).toHaveAccessibleDescription("Remove editor access");
    await expect(canvas.queryByText("Last sign-in")).not.toBeInTheDocument();
    await expect(args.onChange).toHaveBeenLastCalledWith({
      isEditor: true,
      designerUsername: null,
    });
    await userEvent.click(canvas.getByText("Alex Morgan"));
    await expect(canvas.getByText("Last sign-in")).toBeVisible();
    await userEvent.click(canvas.getByRole("combobox", { name: "Designer record" }));
    await userEvent.click(canvas.getByRole("option", { name: "Helen Roberts" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      isEditor: true,
      designerUsername: "helen",
    });
    await userEvent.click(canvas.getByText("Alex Morgan"));
    await expect(
      canvas.queryByRole("combobox", { name: "Designer record" }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByText("Alex Morgan"));
    await expect(canvas.getByRole("combobox", { name: "Designer record" })).toHaveValue(
      "Helen Roberts",
    );
    await userEvent.click(editorToggle);
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Remove editor access from Alex Morgan?" }),
      ).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Remove editor access" }));
    await expect(editorToggle).toHaveAttribute("aria-pressed", "false");
    await expect(args.onChange).toHaveBeenLastCalledWith({
      isEditor: false,
      designerUsername: "helen",
    });
    await userEvent.click(canvas.getByRole("combobox", { name: "Designer record" }));
    await userEvent.click(canvas.getByRole("option", { name: "N/A" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      isEditor: false,
      designerUsername: null,
    });
  },
});

export const GrantEditorConfirmation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Editor access for Alex Morgan" }));
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Grant editor access to Alex Morgan?" }),
      ).toBeVisible(),
    );
    await expect(
      canvas.getByText("They will be able to create, edit, and delete all catalogue entries."),
    ).toBeVisible();
    await expect(args.onChange).not.toHaveBeenCalled();
  },
});

export const RemoveEditorConfirmation = meta.story({
  args: {
    user: {
      ...account,
      id: "helen",
      name: "Helen Roberts",
      isEditor: true,
      designerUsername: "helen",
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Editor access for Helen Roberts" }));
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Remove editor access from Helen Roberts?" }),
      ).toBeVisible(),
    );
    await expect(
      canvas.getByText(
        "They will lose editor permissions to create, edit, and delete catalogue entries. Any designer access will remain.",
      ),
    ).toBeVisible();
    await expect(args.onChange).not.toHaveBeenCalled();
  },
});

export const CancelEditorConfirmation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const editorToggle = canvas.getByRole("button", { name: "Editor access for Alex Morgan" });
    await userEvent.click(editorToggle);
    await expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(editorToggle).toHaveFocus());
    await expect(args.onChange).not.toHaveBeenCalled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "false");
  },
});

export const EditorAndDesigner = meta.story({
  args: {
    user: {
      ...account,
      id: "helen",
      name: "Helen Roberts",
      email: "helen@example.com",
      isEditor: true,
      designerUsername: "helen",
    },
    open: true,
  },
});

export const RemovingDesigner = meta.story({
  args: {
    user: {
      ...account,
      id: "helen",
      name: "Helen Roberts",
      email: "helen@example.com",
      isEditor: true,
      designerUsername: "helen",
    },
    open: true,
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Designer record" }));
    await userEvent.click(canvas.getByRole("option", { name: "N/A" }));
    await expect(args.onChange).toHaveBeenCalledWith({
      isEditor: true,
      designerUsername: null,
    });
  },
});

export const Admin = meta.story({
  args: {
    user: {
      ...account,
      id: "sam",
      name: "Sam Taylor",
      isAdmin: true,
      email: null,
      lastSignInAt: null,
    },
    open: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Admin access for Sam Taylor" }),
    ).toHaveAttribute("aria-pressed", "true");
    const editorToggle = canvas.getByRole("button", { name: "Editor access for Sam Taylor" });
    await expect(editorToggle).toBeVisible();
    await expect(editorToggle).toBeDisabled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "false");
  },
});

export const AdminAndEditor = meta.story({
  args: {
    user: { ...account, isAdmin: true, isEditor: true },
    open: true,
  },
  play: async ({ canvas }) => {
    const editorToggle = canvas.getByRole("button", { name: "Editor access for Alex Morgan" });
    await expect(editorToggle).toBeVisible();
    await expect(editorToggle).toBeDisabled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "true");
  },
});

export const CurrentUser = meta.story({
  args: { user: { ...account, isAdmin: true }, isCurrentUser: true, open: true },
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole("button", { name: "Admin access for Alex Morgan" });
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeDisabled();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  },
});

export const Saving = meta.story({
  args: { saving: true, open: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Editor access for Alex Morgan" }),
    ).toBeDisabled();
    await expect(canvas.getByRole("combobox", { name: "Designer record" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(
      canvas.getByRole("button", { name: "Admin access for Alex Morgan" }),
    ).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Delete user Alex Morgan" })).toBeDisabled();
  },
});

export const AdminAccess = meta.story({
  args: { open: true },
  play: async ({ canvas, userEvent, args }) => {
    const toggle = canvas.getByRole("button", { name: "Admin access for Alex Morgan" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Grant admin access to Alex Morgan?" }),
      ).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(toggle).toHaveFocus());
    await waitFor(
      () => expect(canvas.queryByRole("alertdialog", { hidden: true })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    await expect(args.onAdminChange).not.toHaveBeenCalled();
    await userEvent.click(toggle);
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Grant admin access to Alex Morgan?" }),
      ).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Grant admin access" }));
    await waitFor(() => expect(args.onAdminChange).toHaveBeenLastCalledWith(true));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Admin access for Alex Morgan" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await waitFor(
      () => expect(canvas.queryByRole("alertdialog", { hidden: true })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    await userEvent.click(canvas.getByRole("button", { name: "Admin access for Alex Morgan" }));
    await waitFor(() =>
      expect(
        canvas.getByRole("alertdialog", { name: "Remove admin access from Alex Morgan?" }),
      ).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Remove admin access" }));
    await waitFor(() => expect(args.onAdminChange).toHaveBeenLastCalledWith(false));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Admin access for Alex Morgan" })).toHaveAttribute(
        "aria-pressed",
        "false",
      ),
    );
  },
});

export const DeleteConfirmation = meta.story({
  args: { open: true },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete user Alex Morgan" }));
    await waitFor(() =>
      expect(canvas.getByRole("alertdialog", { name: "Delete Alex Morgan?" })).toBeVisible(),
    );
    await expect(
      canvas.getByText(/permanently deletes the account for alex@example.com/),
    ).toBeVisible();
    await expect(args.onDelete).not.toHaveBeenCalled();
  },
});

export const DeleteWithoutEmail = meta.story({
  args: { user: { ...account, email: null }, open: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete user Alex Morgan" }));
    await waitFor(() =>
      expect(canvas.getByRole("alertdialog", { name: "Delete Alex Morgan?" })).toBeVisible(),
    );
    await expect(canvas.getByText(/permanently deletes the account, including/)).toBeVisible();
  },
});

export const DeleteUser = meta.story({
  args: { open: true },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete user Alex Morgan" }));
    await userEvent.click(canvas.getByRole("button", { name: /^Delete user$/ }));
    await expect(args.onDelete).toHaveBeenCalledOnce();
  },
});

export const MissingDates = meta.story({
  args: { user: { ...account, createdAt: null, lastSignInAt: null }, open: true },
});
