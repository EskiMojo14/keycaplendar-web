import { pluralise } from "#/utils";

export const title = "Profiles";
export const description = "Manage keyset profiles";

export const create = "Create profile";
export const emptyTitle = "No profiles yet";
export const emptyAction = "Add a profile";
export const edit = "Edit profile";
export const cherry = "Cherry";
export const manufacturer = "Default manufacturer";
export const material = "Default material";
export const sculpt = "Default sculpt";
export const sculptHint = "e.g. 0-1-2-3-4-5";
export const loadingDefaults = "Loading options";
export const defaultsError = "Could not load manufacturer and material options.";
export const createError = "Failed to create profile";
export const updateError = "Failed to update profile";
export const unavailable = "This profile is no longer available.";
export const refreshError = "Could not refresh profiles.";
export const keysetCount = (count: number) => pluralise`${count} ${[count, "keyset"]}`;
export const deleteError = (name: string) => `Could not delete ${name}.`;
export const deleteConfirmation = (name: string) => `Are you sure you want to delete ${name}?`;
