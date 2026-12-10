import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { SortBy } from "#/routes/_signed-in/manage/_admin/users/-constants";
import type { Role } from "#/shared/lib/auth/account";
import { sharedEnv } from "#/shared/lib/env";
import type { SortDir } from "#/shared/lib/sort";
import type { createClient } from "#/shared/lib/supabase";
import type { Database } from "#types/supabase";

type Supabase = ReturnType<typeof createClient>;

interface UserListFilters {
  accountId: string;
  query: string;
  roles: Array<Role>;
  sortBy: SortBy;
  sortDir: SortDir;
}

interface UserListFilterInput {
  query?: string;
  filter?: ReadonlySet<Role>;
  sortBy: SortBy;
  sortDir: SortDir;
}

export function normalizeUserListFilters({
  query = "",
  filter,
  sortBy,
  sortDir,
}: UserListFilterInput) {
  return { query: query.trim(), roles: [...(filter ?? [])].toSorted(), sortBy, sortDir };
}

interface UserCursor {
  id: string;
  value: string | null;
}

export interface AdminUsersPage {
  users: Database["public"]["Functions"]["admin_users"]["Returns"];
  next: UserCursor | null;
}

const pageSize = 50;
// This local-only account keeps disposable test admins from being the last admin.
const localTestAdminId = "b6288c4c-f49d-4c54-8666-290b8451a3e2";
const localSupabase = ["localhost", "127.0.0.1", "[::1]"].includes(
  new URL(sharedEnv.VITE_SUPABASE_URL).hostname,
);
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
        users: localSupabase ? users.filter((user) => user.id !== localTestAdminId) : users,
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
