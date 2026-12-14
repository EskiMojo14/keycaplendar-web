import { pluralise } from "#/utils";

export const title = "Materials";
export const description = "Manage keyset materials";
export const create = "Create material";
export const emptyTitle = "No materials yet";
export const emptyDescription = "Add a material to describe keysets.";
export const emptyAction = "Add a material";
export const edit = "Edit material";
export const nameLabel = "Name";
export const nameRequired = "Name is required";
export const cancel = "Cancel";
export const save = "Save";
export const createAction = "Create";
export const createError = "Failed to create material";
export const updateError = "Failed to update material";
export const unavailable = "This material is no longer available.";
export const refreshError = "Could not refresh materials.";
export const retry = "Retry";
export const usage = (keysets: number, profiles: number) =>
  `${pluralise`${keysets} ${[keysets, "keyset"]}`}, ${pluralise`${profiles} ${[profiles, "profile"]}`}`;
export const editLabel = (name: string) => `Edit ${name}`;
export const deleteLabel = (name: string) => `Delete ${name}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}? Keysets using this material will not be deleted.`;
export const deleteAction = "Delete";
