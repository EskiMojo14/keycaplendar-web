import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import {
  adminDesignersKey,
  adminUsersKey,
} from "#/routes/_signed-in/manage/_admin/users/-components/list/queries";
import { invalidateCatalogueData } from "#/routes/_signed-in/manage/data/-invalidate";
import { batchQuery, retryTransactionRollback } from "#/shared/lib/supabase";
import type { AppSupabaseClient, FunctionReturn } from "#types/supabase";

export type Designer = FunctionReturn<"designer_management_list">[number];

export function getAllDesigners(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["designers", "__all__"],
    queryFn: async ({ signal }) =>
      batchQuery(supabase.rpc("designer_management_list").order("username"), signal),
  });
}

function invalidateDesigners(client: QueryClient, supabase: AppSupabaseClient) {
  return invalidateCatalogueData(client, {
    queryKeys: [
      getAllDesigners(supabase).queryKey,
      catalogueFilterOptions(supabase, "designers").queryKey,
      adminDesignersKey,
      adminUsersKey,
    ],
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
