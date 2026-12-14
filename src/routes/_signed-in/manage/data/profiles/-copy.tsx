import { pluralise } from "#/utils";

export const title = "Profiles";
export const description = "Manage keyset profiles";

export const create = "Create profile";
export const emptyTitle = "No profiles yet";
export const emptyDescription = "Add a profile to make it available for keysets.";
export const emptyAction = "Add a profile";
export const edit = "Edit profile";
export const nameLabel = "Name";
export const cherry = "Cherry";
export const nameRequired = "Name is required";
export const manufacturer = "Default manufacturer";
export const material = "Default material";
export const sculpt = "Default sculpt";
export const sculptHint = "e.g. 0-1-2-3-4-5";
export const sculptInvalid = "Enter row labels separated by hyphens.";
export const loadingDefaults = "Loading options";
export const defaultsError = "Could not load manufacturer and material options.";
export const retry = "Retry";
export const cancel = "Cancel";
export const createAction = "Create";
export const save = "Save";
export const createError = "Failed to create profile";
export const updateError = "Failed to update profile";
export const unavailable = "This profile is no longer available.";

export const list = {
  count: (count: number) => pluralise`${count} ${[count, "keyset"]}`,
  refreshError: "Could not refresh profiles.",
  retry: "Retry",
};

export const editProfile = (name: string) => `Edit ${name}`;

export const deleteProfile = {
  label: (name: string) => `Delete ${name}`,
  error: (name: string) => `Could not delete ${name}`,
  confirm: {
    title: (name: string) => `Delete ${name}`,
    message: (name: string) => `Are you sure you want to delete ${name}?`,
    confirm: "Delete",
  },
};
