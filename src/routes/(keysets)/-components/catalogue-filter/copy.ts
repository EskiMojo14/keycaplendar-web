import type { FilterKind } from "#/routes/(keysets)/(explore)/-queries";

export const kind: Record<FilterKind, string> = {
  profiles: "Profiles",
  materials: "Materials",
  manufacturers: "Manufacturers",
  regions: "Regions",
  vendors: "Vendors",
  designers: "Designers",
};

export const anyCherry = "Any Cherry";
export const shipping = "Shipping";
export const shipped = "Shipped";
export const unshipped = "Unshipped";
export const include = "Include";
export const exclude = "Exclude";
export const includeMode = (label: string) => `Include ${label}`;
export const excludeMode = (label: string) => `Exclude ${label}`;
export const selectionMode = (label: string) => `${label} selection mode`;
export const loading = (label: string) => `Loading ${label.toLowerCase()}`;
export const error = (label: string) => `Could not load ${label.toLowerCase()}.`;
export const refreshError = (label: string) => `Could not refresh ${label.toLowerCase()}.`;
export const retry = "Retry";
