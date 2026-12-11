import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { exploreKeysetsAccountKey } from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import {
  adminDesignersKey,
  adminUsersKey,
} from "#/routes/_signed-in/manage/_admin/users/-components/list/queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Database } from "#types/supabase";

export type Designer =
  Database["public"]["Functions"]["designer_management_list"]["Returns"][number];

export function getAllDesigners(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["designers", "__all__"],
    queryFn: async ({ signal }) => {
      const designers: Array<Designer> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .rpc("designer_management_list")
          .order("username")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        designers.push(...data);
        if (data.length < batchSize) return designers;
      }
    },
  });
}

async function invalidateDesigners(client: QueryClient, supabase: AppSupabaseClient) {
  const keysetQueryNames = [
    exploreKeysetsAccountKey(null)[0],
    keysetSearchAccountKey(null)[0],
    savedSetsAccountKey("")[0],
    keysetDetailOptions(supabase, "").queryKey[0],
  ];
  await promiseAllKeyed({
    designers: client.invalidateQueries({ queryKey: getAllDesigners(supabase).queryKey }),
    adminDesigners: client.invalidateQueries({ queryKey: adminDesignersKey }),
    adminUsers: client.invalidateQueries({ queryKey: adminUsersKey }),
    keysets: client.invalidateQueries({
      predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
    }),
  });
}

export function saveDesigner(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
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
