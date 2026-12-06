import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { Role, SortBy } from "#/routes/_signed-in/admin/users/-constants";
import type { SortDir } from "#/shared/lib/sort";
import type { createClient } from "#/shared/lib/supabase";

type Supabase = ReturnType<typeof createClient>;

interface UserListFilters {
  accountId: string;
  query: string;
  roles: Array<Role>;
  sortBy: SortBy;
  sortDir: SortDir;
}

interface UserCursor {
  id: string;
  value: string | null;
}

const pageSize = 50;
export const adminUsersKey = ["admin-users"] as const;
export const adminDesignersKey = ["admin-designer-options"] as const;

export function adminUsersOptions(supabase: Supabase, filters: UserListFilters) {
  return infiniteQueryOptions({
    queryKey: [...adminUsersKey, filters],
    initialPageParam: null as UserCursor | null,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error } = await supabase
        .rpc("admin_users", {
          p_query: filters.query,
          p_roles: filters.roles,
          p_sort_by: filters.sortBy,
          p_sort_dir: filters.sortDir,
          ...(pageParam && {
            p_after_id: pageParam.id,
            p_after_value: pageParam.value ?? "",
            p_after_null: pageParam.value === null,
          }),
        })
        .abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error("Could not load users.", error);
        throw error;
      }
      const users = data.slice(0, pageSize);
      const last = users.at(-1);
      return {
        users,
        next:
          data.length > pageSize && last ? { id: last.id, value: last.sort_value ?? null } : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.next,
  });
}

export function adminDesignerOptions(supabase: Supabase, accountId: string) {
  return queryOptions({
    queryKey: [...adminDesignersKey, accountId],
    queryFn: async ({ signal }) => {
      const designers = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data, error } = await supabase
          .rpc("admin_designer_options")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal);
        if (error) {
          if (!signal.aborted) console.error("Could not load designer options.", error);
          throw error;
        }
        designers.push(...data);
        if (data.length < batchSize) return designers;
      }
    },
  });
}
