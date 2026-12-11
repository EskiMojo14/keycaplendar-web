import { pluralise } from "#/utils";

export const title = "Vendors";
export const description = "Manage keyset vendors";
export const create = "Create vendor";
export const emptyTitle = "No vendors yet";
export const emptyDescription = "Add a vendor to record where keysets are sold.";
export const emptyAction = "Add a vendor";
export const edit = "Edit vendor";
export const nameLabel = "Name";
export const nameRequired = "Name is required";
export const country = "Country code";
export const countryHint = "Optional two-letter country code, for example GB.";
export const countryInvalid = "Enter a two-letter country code.";
export const cancel = "Cancel";
export const save = "Save";
export const createAction = "Create";
export const createError = "Failed to create vendor";
export const updateError = "Failed to update vendor";
export const unavailable = "This vendor is no longer available.";
export const refreshError = "Could not refresh vendors.";
export const retry = "Retry";
export const listingCount = (count: number) => pluralise`${count} ${[count, "listing"]}`;
export const editLabel = (name: string) => `Edit ${name}`;
export const deleteLabel = (name: string) => `Delete ${name}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}, their listings and associated catalogue review issues? Keysets will not be deleted.`;
export const deleteAction = "Delete";
