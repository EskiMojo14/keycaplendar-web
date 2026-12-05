export const title = "Users";
export const comingSoon = "User management is coming soon";

export const metadata = {
  title,
  description: "Manage Keycaplendar user access.",
} as const;

export const sortLabel = "Sort users";
export const searchLabel = "Search users";

export const userItem = {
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
    label: (name: string) => `Editor access for ${name}`,
    grant: {
      label: "Grant editor access",
      title: (name: string) => `Grant editor access to ${name}?`,
      description: "They will be able to create, edit and delete all catalogue entries.",
    },
    remove: {
      label: "Remove editor access",
      title: (name: string) => `Remove editor access from ${name}?`,
      description:
        "They will lose editor permissions to create, edit and delete catalogue entries. Any designer access will remain.",
    },
  },
  adminAccess: {
    label: "Admin access",
    description: "Admins can manage users and catalogue entries.",
  },
  designer: {
    label: "Designer record",
    description: "Link a designer record to grant access to their keysets.",
    none: "N/A",
  },
} as const;
