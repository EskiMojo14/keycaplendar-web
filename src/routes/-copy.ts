export const pageDescription =
  "Explore keycap group buys, interest checks, release timelines, and statistics with Keycaplendar.";

export const fallback = {
  errorTitle: "Something went wrong",
  errorMessage: "We couldn't load this page. Please try again.",
  retry: "Try again",
  notFoundTitle: "Page not found",
  notFoundMessage: "The page you're looking for doesn't exist or has moved.",
  goHome: "Go home",
  loading: "Loading page",
} as const;

export const account = {
  label: "Account",
  signOut: "Sign out",
  signOutError: "Could not sign out. Please try again.",
} as const;

export const navigation = {
  explore: "Explore",
  mySets: "My Sets",
  statistics: "Statistics",
} as const;

export const signIn = {
  title: "Sign in",
  description: "Sign in or create an account to see your sets.",
  error: "Sign-in failed. Please try again.",
  github: "Sign in with GitHub",
} as const;

export const signInMetadata = {
  title: signIn.title,
  description: "Sign in to Keycaplendar to manage your favorite, bought, and hidden keycap sets.",
} as const;
