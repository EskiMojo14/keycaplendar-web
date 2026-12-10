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

export const navigation = {
  explore: "Explore",
  search: "Search",
  mySets: "My Sets",
  statistics: "Statistics",
  manage: "Manage",
  addKeyset: "Add keyset",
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
