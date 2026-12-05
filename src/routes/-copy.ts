export const pageDescription =
  "Explore keycap group buys, interest checks, release timelines, and statistics with Keycaplendar.";

export const fallback = {
  error: {
    title: "Something went wrong",
    message: "We couldn't load this page. Please try again.",
    retry: "Try again",
  },
  notFound: {
    title: "Page not found",
    message: "I could have sworn I'd left it here.",
    goHome: "Go home",
  },
  loading: "Loading page",
} as const;

export const account = {
  label: "Account",
  signOut: "Sign out",
  signOutError: "Could not sign out. Please try again.",
  manageGroup: "Manage account",
  deleteAccount: "Delete account",
} as const;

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

export const navigation = {
  explore: "Explore",
  search: "Search",
  mySets: "My Sets",
  statistics: "Statistics",
  admin: "Admin",
} as const;

export const signIn = {
  title: "Sign in",
  description: "Keep track of your sets in one place. Sign in or create an account to get started.",
  error: "Sign-in failed. Please try again.",
  github: "Sign in with GitHub",
} as const;

export const signInMetadata = {
  title: signIn.title,
  description: "Sign in to Keycaplendar to manage your favourite, bought, and hidden keycap sets.",
} as const;
