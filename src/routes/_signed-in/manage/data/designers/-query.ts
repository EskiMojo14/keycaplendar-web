import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import {
  adminDesignersKey,
  adminUsersKey,
} from "#/routes/_signed-in/manage/_admin/users/-components/list/queries";
import { isKeysetFamilyQuery } from "#/shared/lib/keyset-query-keys";
import { batchQuery, retryTransactionRollback } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, FunctionReturn } from "#types/supabase";

export type Designer = FunctionReturn<"designer_management_list">[number];

export function getAllDesigners(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["designers", "__all__"],
    queryFn: async ({ signal }) =>
      batchQuery(supabase.rpc("designer_management_list").order("username"), signal),
  });
}

async function invalidateDesigners(client: QueryClient, supabase: AppSupabaseClient) {
  await promiseAllKeyed({
    designers: client.invalidateQueries({ queryKey: getAllDesigners(supabase).queryKey }),
    filters: client.invalidateQueries({
      queryKey: catalogueFilterOptions(supabase, "designers").queryKey,
    }),
    adminDesigners: client.invalidateQueries({ queryKey: adminDesignersKey }),
    adminUsers: client.invalidateQueries({ queryKey: adminUsersKey }),
    keysets: client.invalidateQueries({
      predicate: isKeysetFamilyQuery,
    }),
  });
}

export function saveDesigner(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (username: string) => {
      if (original === undefined) {
        await supabase.from("designers").insert({ username }).throwOnError();
        return;
      }
      await supabase
        .from("designers")
        .update({ username })
        .eq("username", original)
        .select("username")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _username, _result, { client }) => invalidateDesigners(client, supabase),
  });
}

export function deleteDesigner(supabase: AppSupabaseClient) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (username: string) => {
      await supabase
        .from("designers")
        .delete()
        .eq("username", username)
        .select("username")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _username, _result, { client }) => invalidateDesigners(client, supabase),
  });
}
