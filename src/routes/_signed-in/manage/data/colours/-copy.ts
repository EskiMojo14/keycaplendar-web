export const title = "Colours";
export const description = "Manage keyset colour systems and colours";
export const systemsHeading = "Colour systems";
export const coloursHeading = "Colours";
export const createMenu = "Create colour or system";
export const createColour = "Create colour";
export const createSystem = "Create colour system";
export const editColour = "Edit colour";
export const editSystem = "Edit colour system";
export const nameLabel = "Name";
export const code = "Colour code";
export const codeHint = (example: string) => `e.g. ${example}`;
export const invalidCode = (systemName: string, example: string) =>
  `Enter a ${systemName} code, such as ${example}`;
export const colour = "Colour";
export const system = "Colour system";
export const hex = "Hex colour";
export const hexHint = "e.g. abc or ff0000";
export const hexSuggestedHint = (systemName: string) =>
  `Approximated from a ${systemName} colour chart`;
export const allowCopy = "Allow copying the hex";
export const required = "This field is required";
export const invalidHex = "Enter a three- or six-digit hex colour, such as abc or ff0000";
export const cancel = "Cancel";
export const create = "Create";
export const save = "Save";
export const saveError =
  "Could not save your changes. Check for duplicate names or codes and try again.";
export const emptyTitle = "No colour systems yet";
export const emptyDescription = "Create a colour system before adding colours.";
export const refreshError = "Could not refresh colours.";
export const retry = "Retry";
export const deleteAction = "Delete";
export const deleteError = "Could not delete the item.";
/** Marks a generic colour system; others need no description. */
export const genericSystem = "Generic colour system";
export const editSystemLabel = (name: string) => `Edit colour system ${name}`;
export const deleteSystemLabel = (name: string) => `Delete colour system ${name}`;
export const editColourLabel = (systemName: string, colourCode: string) =>
  `Edit ${systemName} ${colourCode}`;
export const deleteColourLabel = (systemName: string, colourCode: string) =>
  `Delete ${systemName} ${colourCode}`;
export const deleteSystemConfirmation = (name: string) =>
  `Delete ${name}? All its colours and their associations with keysets will be removed. Keysets will not be deleted.`;
export const deleteColourConfirmation = (systemName: string, colourCode: string) =>
  `Delete ${systemName} ${colourCode}? Its associations with keysets will be removed. Keysets will not be deleted.`;
