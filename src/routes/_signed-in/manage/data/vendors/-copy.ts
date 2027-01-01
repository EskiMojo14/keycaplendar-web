import { pluralise } from "#/utils";

export const title = "Vendors";
export const description = "Manage keyset vendors";
export const create = "Create vendor";
export const emptyTitle = "No vendors yet";
export const emptyAction = "Add a vendor";
export const edit = "Edit vendor";
export const createError = "Failed to create vendor";
export const updateError = "Failed to update vendor";
export const unavailable = "This vendor is no longer available.";
export const refreshError = "Could not refresh vendors.";
export const listingCount = (count: number) => pluralise`${count} ${[count, "listing"]}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) =>
  `Delete ${name}, their listings, associated kit prices, and catalogue review issues? Keysets will not be deleted.`;
