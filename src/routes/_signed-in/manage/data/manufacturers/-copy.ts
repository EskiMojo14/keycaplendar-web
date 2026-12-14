import { pluralise } from "#/utils";

export const title = "Manufacturers";
export const description = "Manage keyset manufacturers";
export const create = "Create manufacturer";
export const emptyTitle = "No manufacturers yet";
export const emptyDescription = "Add a manufacturer to describe who makes keysets.";
export const emptyAction = "Add a manufacturer";
export const edit = "Edit manufacturer";
export const nameLabel = "Name";
export const nameRequired = "Name is required";
export const country = "Country code";
export const countryHint = "e.g. GB";
export const countryInvalid = "Enter a two-letter country code.";
export const cancel = "Cancel";
export const save = "Save";
export const createAction = "Create";
export const createError = "Failed to create manufacturer";
export const updateError = "Failed to update manufacturer";
export const unavailable = "This manufacturer is no longer available.";
export const refreshError = "Could not refresh manufacturers.";
export const retry = "Retry";
export const usage = (keysets: number, profiles: number) =>
  `${pluralise`${keysets} ${[keysets, "keyset"]}`}, ${pluralise`${profiles} ${[profiles, "profile"]}`}`;
export const editLabel = (name: string) => `Edit ${name}`;
export const deleteLabel = (name: string) => `Delete ${name}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}? Keysets using this manufacturer will not be deleted.`;
export const deleteAction = "Delete";
