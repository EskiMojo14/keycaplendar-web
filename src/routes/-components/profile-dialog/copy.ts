export const profile = {
  title: "Edit profile",
  description: "Choose how your name and picture appear in KeycapLendar.",
  displayName: {
    label: "Display name",
    fallback: (name: string) => `Leave blank to use ${name}.`,
  },
  avatar: {
    label: "Profile picture",
    upload: "Upload",
    supportingText: "PNG, JPEG, WebP, GIF, or AVIF, up to 5 MB.",
    tooLarge: "Choose a picture smaller than 5 MB.",
    notImage: "Choose an image file.",
    invalid: "We couldn't read that picture. Try a different image.",
    missing: "Your uploaded picture has been removed. Upload a new one or choose another option.",
    remove: "Remove",
    restoreOriginal: "Use original",
  },
  cancel: "Cancel",
  save: "Save",
  error: "Could not save your profile. Please try again.",
} as const;

export const resetNotice = {
  message: "An admin reset your display name and profile picture.",
  dismiss: "Dismiss",
  action: "Edit profile",
  acknowledgeError: "Couldn't dismiss the notice.",
} as const;
