export const deleteAccount = {
  title: "Delete your account?",
  description: "This permanently deletes your Keycaplendar account. You can't undo this.",
  removed:
    "Your saved preferences, any editor or admin access, and the link to your designer profile will be removed.",
  kept: "Keysets and designer profiles in the catalogue will stay published.",
  cancel: "Cancel",
  confirm: "Delete account",
  lastAdminError: "You're the only admin. Make another user an admin before deleting your account.",
  error: "Could not delete your account. Please try again.",
  deleted: "Your account has been deleted.",
} as const;
