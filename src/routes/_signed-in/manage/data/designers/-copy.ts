import { pluralise } from "#/utils";

export const title = "Designers";
export const description = "Manage keyset designers";
export const create = "Create designer";
export const emptyTitle = "No designers yet";
export const emptyDescription = "Add a designer to keep track of their keysets.";
export const emptyAction = "Add a designer";
export const edit = "Edit designer";
export const username = "Name";
export const usernameRequired = "Name is required";
export const cancel = "Cancel";
export const save = "Save";
export const createAction = "Create";
export const createError = "Failed to create designer";
export const updateError = "Failed to update designer";
export const unavailable = "This designer is no longer available.";
export const refreshError = "Could not refresh designers.";
export const retry = "Retry";
export const keysetCount = (count: number) => pluralise`${count} ${[count, "keyset"]}`;
export const editLabel = (name: string) => `Edit ${name}`;
export const deleteLabel = (name: string) => `Delete ${name}`;
export const deleteError = (name: string) =>
  `Could not delete ${name}. Unlink any account and ensure each keyset has another designer.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}, remove them from their keysets, and delete their catalogue review issues? Each keyset must still have a designer.`;
export const deleteAction = "Delete";
