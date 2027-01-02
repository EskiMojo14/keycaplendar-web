import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const metadata = {
  title: "Keycap Set Collections",
  description: "Organise keycap sets into your own collections on KeycapLendar.",
};
export const heading = "Collections";
export const loading = "Loading collections…";
export const listLabel = "Your collections";
export const emptyTitle = "No collections yet";
export const refreshError = "Could not refresh collections.";
export const retry = "Retry";

export function supporting(keysetCount: number, shared: boolean) {
  const count = pluralise`${integer.format(keysetCount)} ${[keysetCount, "set"]}`;
  return shared ? `${count} · Shared` : count;
}

export const actions = {
  tooltip: "Actions",
  label: (name: string) => `Actions for ${name}`,
  edit: "Edit",
  share: "Create share link",
  stopSharing: "Stop sharing",
  delete: "Delete",
} as const;

export const sharing = {
  nameNeeded: "Choose a display name to share collections.",
  editProfile: "Edit profile",
  startTitle: (name: string) => `Share ${name}?`,
  startError: (name: string) => `Could not share ${name}.`,
  stopError: (name: string) => `Could not stop sharing ${name}.`,
  stopTitle: (name: string) => `Stop sharing ${name}?`,
  stopDescription:
    "The current link will stop working for good. If you share this collection again, it will get a new link.",
} as const;

export const deletion = {
  title: (name: string) => `Delete ${name}?`,
  description: "The sets in it will stay in the calendar.",
  sharedDescription: "Its share link will stop working. The sets in it will stay in the calendar.",
  deleted: (name: string) => `${name} deleted.`,
  alreadyDeleted: (name: string) => `${name} was already deleted.`,
  error: (name: string) => `Could not delete ${name}.`,
  undo: "Undo",
  restored: (name: string) => `${name} restored.`,
  restoreExpired: (name: string) => `${name} can no longer be restored.`,
  restoreError: (name: string) => `Could not restore ${name}.`,
  retry: "Retry",
} as const;
