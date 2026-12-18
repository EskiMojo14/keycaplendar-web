import type { SortBy } from "#/routes/_signed-in/manage/_admin/users/-constants";
import type { Role } from "#/shared/lib/auth/account";
import type { SortDir } from "#/shared/lib/sort";

export const title = "Users";

export const emptyState = {
  title: "No users found",
  description: "Adjust your search or filters to find users.",
} as const;

export const list = {
  loading: "Loading users",
  errorTitle: "Could not load users",
  errorDescription: "Try again to load the user list.",
  moreError: "Could not load more users.",
  refreshUsersError: "Could not refresh users. The list may be out of date.",
  refreshDesignersError: "Could not refresh designer options. They may be out of date.",
  retry: "Try again",
  loadMore: "Load more",
  saveError: "Could not update user access. Please try again.",
  deleteError: "Could not delete the user. Please try again.",
  lastAdminError: "The last admin cannot be deleted. Make another user an admin first.",
  lastAdminAccessError: "The last admin cannot be removed. Make another user an admin first.",
  adminAccessUpdated: "Admin access updated.",
  deleted: "User deleted.",
  profileReset: "Profile reset.",
  resetProfileError: "Could not reset the profile. Please try again.",
} as const;

export const metadata = {
  title,
  description: "Manage Keycaplendar user access.",
} as const;

export const sortLabel = "Sort users";
export const searchLabel = "Search users";

const roles: Record<Role, { label: string; icon: string }> = {
  designer: { label: "Designer", icon: "brush" },
  editor: { label: "Editor", icon: "person_edit" },
  admin: { label: "Admin", icon: "person_shield" },
};

export const roleFilters = {
  label: "Filter users by role",
  roles,
};

interface SortLabel {
  label: string;
  icon: string;
  canFill?: boolean;
}

interface SortFieldLabel extends SortLabel {
  order: Record<SortDir, SortLabel>;
}

const alphaSort: Record<SortDir, SortLabel> = {
  asc: { label: "A-Z", icon: "sort_by_alpha", canFill: false },
  desc: { label: "Z-A", icon: "sort_by_alpha", canFill: false },
};
const timeSort: Record<SortDir, SortLabel> = {
  asc: { label: "Oldest", icon: "history", canFill: false },
  desc: { label: "Newest", icon: "update", canFill: false },
};

const sortFields: Record<SortBy, SortFieldLabel> = {
  name: {
    label: "Name",
    icon: "badge",
    order: alphaSort,
  },
  email: {
    label: "Email",
    icon: "alternate_email",
    canFill: false,
    order: alphaSort,
  },
  last_sign_in_at: {
    label: "Last sign-in",
    icon: "login",
    canFill: false,
    order: timeSort,
  },
  created_at: {
    label: "Created at",
    icon: "person_add",
    canFill: false,
    order: timeSort,
  },
};

export const sortOptions = {
  sortBy: "Sort by",
  order: "Sort order",
  options: sortFields,
} as const;

export const userItem = {
  adminLabel: "Admin",
  editorLabel: "Editor",
  noEmail: "No email",
  detailsLabel: (name: string) => `Details and access for ${name}`,
  timestampUtc: (date: string) => `${date} UTC`,
  created: {
    label: "Account created",
    unavailable: "Not available",
  },
  lastSignIn: {
    label: "Last sign-in",
    never: "Never",
  },
  editorAccess: {
    tooltip: "Editor access",
    label: (name: string) => `Editor access for ${name}`,
    grant: {
      label: "Grant editor access",
      title: (name: string) => `Grant editor access to ${name}?`,
      description: "They will be able to create, edit, and delete all catalogue entries.",
    },
    remove: {
      label: "Remove editor access",
      title: (name: string) => `Remove editor access from ${name}?`,
      description:
        "They will lose editor permissions to create, edit, and delete catalogue entries. Any designer access will remain.",
    },
  },
  adminAccess: {
    label: "Admin access",
    accessibleLabel: (name: string) => `Admin access for ${name}`,
    grant: {
      label: "Grant admin access",
      title: (name: string) => `Grant admin access to ${name}?`,
      description: "They will be able to manage users and all catalogue entries.",
    },
    remove: {
      label: "Remove admin access",
      title: (name: string) => `Remove admin access from ${name}?`,
      description:
        "They will lose admin permissions. Any separately assigned editor or designer access will remain.",
    },
  },
  designer: {
    label: "Designer record",
    description: "Link a designer record to grant access to their keysets.",
    none: "N/A",
  },
  resetProfile: {
    label: "Reset profile",
    accessibleLabel: (name: string) => `Reset profile for ${name}`,
    title: (name: string) => `Reset ${name}'s profile?`,
    description:
      "Their display name and profile picture will go back to the ones from their sign-in account, and any uploaded picture will be deleted. They can choose new ones later.",
  },
  delete: {
    label: "Delete user",
    accessibleLabel: (name: string) => `Delete user ${name}`,
    title: (name: string) => `Delete ${name}?`,
    description: (email?: string) =>
      `This permanently deletes ${email ? `the account for ${email}` : "the account"}, including saved sets, preferences, roles, and designer link. Catalogue entries and designer records remain. This cannot be undone.`,
  },
} as const;
