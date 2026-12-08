import { queryOptions } from "@tanstack/react-query";

import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { Keyset } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";

const pageSize = 1000;

export function savedSetsOptions(
  supabase: ReturnType<typeof createClient>,
  accountId: string,
  category: UserKeysetCategory,
  sort: SortSelection<KeysetSortBy>,
) {
  return queryOptions({
    queryKey: [...savedSetsAccountKey(accountId), category, sort.sortBy, sort.sortDir],
    retry: 1,
    queryFn: async ({ signal }) => {
      const keysets: Array<Keyset> = [];
      let offset = 0;
      while (true) {
        let query = supabase
          .from("keysets_with_status")
          .select("*, ...designers(designers:username), user_keysets!inner(user_id, category)", {
            count: "exact",
          })
          .eq("user_keysets.user_id", accountId)
          .eq("user_keysets.category", category);
        const ascending = sort.sortDir === "asc";
        if (sort.sortBy === "name") {
          query = query.order("profile", { ascending }).order("colorway", { ascending });
        } else if (sort.sortBy === "designer") {
          query = query
            .order("sort_designer", { ascending, nullsFirst: false })
            .order("profile")
            .order("colorway");
        } else {
          query = query.order(sort.sortBy, { ascending, nullsFirst: false });
        }
        const { data, error, count } = await query
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1)
          .abortSignal(signal);
        if (error) {
          if (!signal.aborted) console.error("Could not load saved sets.", error);
          throw error;
        }
        if (count === null) throw new Error("Saved-set count was not returned.");
        keysets.push(...data);
        if (keysets.length >= count) return keysets;
        if (!data.length) throw new Error("Saved-set pagination did not make progress.");
        offset += data.length;
      }
    },
  });
}
