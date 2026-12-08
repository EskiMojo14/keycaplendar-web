import { queryOptions } from "@tanstack/react-query";

import type { createClient } from "#/shared/lib/supabase";

export function savedSetMembershipKey(accountId: string, keysetId: string) {
  return ["keyset-memberships", accountId, keysetId] as const;
}

export function savedSetMutationKey(accountId: string, keysetId: string) {
  return ["update-keyset-membership", accountId, keysetId] as const;
}

export function savedSetsAccountKey(accountId: string) {
  return ["saved-sets", accountId] as const;
}

export function savedSetMembershipOptions(
  supabase: ReturnType<typeof createClient>,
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
