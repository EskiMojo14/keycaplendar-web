import { pluralise } from "#/utils";

export const title = "Profiles";
export const description = "Manage keyset profiles";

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
