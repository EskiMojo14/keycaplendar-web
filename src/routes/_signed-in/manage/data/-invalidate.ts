import { matchQuery, type QueryClient, type QueryKey } from "@tanstack/react-query";

import { isKeysetFamilyQuery } from "#/shared/lib/keysets/query-keys";

interface InvalidateCatalogueDataOptions {
  /** The edited data's own queries, such as its list and catalogue filter options. */
  queryKeys: ReadonlyArray<QueryKey>;
  /** Whether keyset queries show the edited data. Defaults to `true`. */
  keysets?: boolean;
}

/**
 * Invalidates the queries that show edited catalogue data, including keyset queries unless
 * `keysets` is `false`.
 */
export async function invalidateCatalogueData(
  client: QueryClient,
  { queryKeys, keysets = true }: InvalidateCatalogueDataOptions,
) {
  await client.invalidateQueries({
    predicate: (query) =>
      (keysets && isKeysetFamilyQuery(query)) ||
      queryKeys.some((queryKey) => matchQuery({ queryKey }, query)),
  });
}
