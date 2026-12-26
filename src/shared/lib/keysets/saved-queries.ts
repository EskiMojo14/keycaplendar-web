import { queryOptions } from "@tanstack/react-query";

import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import type { AppSupabaseClient } from "#types/supabase";

export interface SavedSetToggle {
  category: UserKeysetCategory;
  selected: boolean;
}

export function savedSetMembershipKey(accountId: string, keysetId: string) {
  return ["keyset-memberships", accountId, keysetId] as const;
}

export function savedSetMutationKey(accountId: string, keysetId: string) {
  return ["update-keyset-membership", accountId, keysetId] as const;
}

export function savedSetMutationScope(accountId: string, keysetId: string) {
  return { id: JSON.stringify(savedSetMutationKey(accountId, keysetId)) };
}

export function isSavedSetToggle(value: unknown): value is SavedSetToggle {
  if (typeof value !== "object" || value === null) return false;
  if (!("category" in value) || !("selected" in value)) return false;
  return (
    (value.category === "favorites" ||
      value.category === "bought" ||
      value.category === "hidden") &&
    typeof value.selected === "boolean"
  );
}

export function savedSetsAccountKey(accountId: string) {
  return [keysetQueryRoots.savedSets, accountId] as const;
}

export function savedSetMembershipOptions(
  supabase: AppSupabaseClient,
  accountId: string,
  keysetId: string,
) {
  return queryOptions({
    queryKey: savedSetMembershipKey(accountId, keysetId),
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_keysets")
        .select("category")
        .eq("user_id", accountId)
        .eq("keyset_id", keysetId)
        .abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error("Could not load saved-set status.", error);
        throw error;
      }
      return data.map(({ category }) => category);
    },
  });
}
