import * as formCopy from "#/routes/(keysets)/-components/collection-form/copy";

export const title = "Save to…";
export const loading = "Loading collections…";
export const loadError = "Your collections could not be loaded.";
export const retry = "Retry";
export const empty = "You don’t have any collections yet.";
export const listLabel = "Your collections";
export const isPrivate = "Private";
export const isShared = "Shared";
export const create = formCopy.create;
export const done = "Done";
export const addError = (name: string) => `Could not add this set to ${name}`;
export const removeError = (name: string) => `Could not remove this set from ${name}`;
