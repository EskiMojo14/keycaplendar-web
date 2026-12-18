export const signIn = {
  title: "Sign in",
  description: "Keep track of your sets in one place. Sign in or create an account to get started.",
  callbackError: "Sign-in failed. Please try again.",
  email: "Email",
  sendEmail: "Continue with email",
  separator: "or",
  github: "Sign in with GitHub",
  githubError: "Sign-in failed. Please try again.",
  sendError: "Could not send the sign-in email. Please try again.",
  rateLimited: "You've asked for a few emails already. Please wait a moment and try again.",
} as const;

export const checkEmail = {
  title: "Check your email",
  sent: (email: string) => `We've sent a sign-in link and code to ${email}.`,
  instructions: "Follow the link in the email, or enter the code here.",
  code: "Sign-in code",
  codeHint: "e.g. 123456",
  verify: "Sign in",
  invalidCode: "That code is incorrect or has expired.",
  verifyError: "Could not sign in. Please try again.",
  differentEmail: "Use a different email",
} as const;
