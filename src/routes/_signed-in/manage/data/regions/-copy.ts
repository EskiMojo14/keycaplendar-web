import { pluralise } from "#/utils";

export const title = "Regions";
export const description = "Manage listing regions";
export const create = "Create region";
export const emptyTitle = "No regions yet";
export const emptyAction = "Add a region";
export const edit = "Edit region";
export const createError = "Failed to create region";
export const updateError = "Failed to update region";
export const unavailable = "This region is no longer available.";
export const refreshError = "Could not refresh regions.";
export const listingCount = (count: number) => pluralise`${count} ${[count, "listing"]}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) => `Delete ${name}? No listings use this region.`;
