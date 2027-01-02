import type { Query } from "@tanstack/react-query";

import { catalogueFilterOptionsKey } from "#/routes/(keysets)/(explore)/-queries";
import { isKeysetFamilyQuery } from "#/shared/lib/keysets/query-keys";

const dependentRoots = new Set<unknown>([
  "keyset-editor",
  catalogueFilterOptionsKey,
  "profiles",
  "designers",
  "vendors",
  "regions",
  "manufacturers",
  "materials",
]);

/** Whether a query shows keysets, or the catalogue data they use and how many use it. */
export function isKeysetDependentQuery(query: Query) {
  return isKeysetFamilyQuery(query) || dependentRoots.has(query.queryKey[0]);
}
