import type { Query } from "@tanstack/react-query";

export const keysetQueryRoots = {
  explore: "explore-keysets",
  search: "keyset-search",
  savedSets: "saved-sets",
  collections: "collection-keysets",
  detail: "keyset-detail",
  statistics: "statistics",
} as const;

const keysetRoots = Object.values(keysetQueryRoots);

export function isKeysetFamilyQuery(query: Query) {
  return keysetRoots.some((root) => query.queryKey[0] === root);
}
