import { pluralise } from "#/utils";

export const title = "Manufacturers";
export const description = "Manage keyset manufacturers";
export const create = "Create manufacturer";
export const emptyTitle = "No manufacturers yet";
export const emptyAction = "Add a manufacturer";
export const edit = "Edit manufacturer";
export const createError = "Failed to create manufacturer";
export const updateError = "Failed to update manufacturer";
export const unavailable = "This manufacturer is no longer available.";
export const refreshError = "Could not refresh manufacturers.";
export const usage = (keysets: number, profiles: number) =>
  `${pluralise`${keysets} ${[keysets, "keyset"]}`}, ${pluralise`${profiles} ${[profiles, "profile"]}`}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}? Keysets using this manufacturer will not be deleted.`;
