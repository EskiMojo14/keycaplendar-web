import type { CollectionIcon } from "#/shared/lib/keysets/collections";

export const create = "New collection";
export const edit = "Edit collection";
export const name = "Name";
export const nameExample = "e.g. Bought";
export const nameRequired = "Name is required";
/** What each icon pictures, rather than what to use it for, which is up to its owner. */
const iconOptions: Record<CollectionIcon, string> = {
  collections_bookmark: "Bookmarks",
  shopping_cart: "Shopping cart",
  redeem: "Gift",
  local_shipping: "Lorry",
  inventory_2: "Box",
  keyboard: "Keyboard",
  savings: "Piggy bank",
  palette: "Paint palette",
};
export const icon = { legend: "Icon", options: iconOptions } as const;
export const visibility = {
  legend: "Visibility",
  private: "Private",
  shared: "Anyone with the link",
  nameNeeded: "To share collections, choose a display name from Edit profile in the account menu.",
} as const;
export const createAction = "Create";
export const save = "Save";
export const cancel = "Cancel";
export const createError = "Could not create the collection";
export const editError = "Could not save the collection";
export const added = (collection: string) => `Added to ${collection}.`;
export const sharingStarted = (collection: string) =>
  `Anyone with the link can now see ${collection}.`;
