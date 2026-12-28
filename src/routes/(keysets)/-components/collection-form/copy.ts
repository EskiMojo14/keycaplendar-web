export const create = "New collection";
export const rename = "Rename collection";
export const name = "Name";
export const nameRequired = "Name is required";
export const visibility = {
  legend: "Visibility",
  private: "Private",
  shared: "Anyone with the link",
  nameNeeded: "To share collections, choose a display name from Edit profile in the account menu.",
} as const;
export const createAction = "Create";
export const save = "Save";
export const cancel = "Cancel";
export const createError = "Could not create the collection";
export const renameError = "Could not rename the collection";
export const added = (collection: string) => `Added to ${collection}.`;
export const sharingStarted = (collection: string) =>
  `Anyone with the link can now see ${collection}.`;
