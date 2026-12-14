import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { isKeysetFamilyQuery } from "#/shared/lib/keyset-query-keys";
import { batchQuery } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Material = Tables<"materials"> & { keyset_count: number; profile_count: number };

export function getAllMaterials(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["materials", "__all__"],
    queryFn: async ({ signal }) => {
      const materialRows = await batchQuery(
        supabase
          .from("materials")
          .select("name, created_at, keysets(count), profiles(count)")
          .order("name"),
        signal,
      );
      return materialRows.map(({ keysets, profiles, ...material }) => {
        const keysetCount = keysets[0]?.count;
        const profileCount = profiles[0]?.count;
        if (keysetCount === undefined || profileCount === undefined) {
          throw new Error("Missing material usage counts");
        }
        return { ...material, keyset_count: keysetCount, profile_count: profileCount };
      });
    },
  });
}

async function invalidateMaterials(client: QueryClient, supabase: AppSupabaseClient) {
  await promiseAllKeyed({
    materials: client.invalidateQueries({ queryKey: getAllMaterials(supabase).queryKey }),
    keysets: client.invalidateQueries({
      predicate: isKeysetFamilyQuery,
    }),
    profiles: client.invalidateQueries({ queryKey: ["profiles"] }),
  });
}

export function saveMaterial(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    mutationFn: async (material: { name: string }) => {
      if (original === undefined) {
        await supabase.from("materials").insert(material).throwOnError();
        return;
      }
      await supabase
        .from("materials")
        .update(material)
        .eq("name", original)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _material, _result, { client }) => invalidateMaterials(client, supabase),
  });
}

export function deleteMaterial(supabase: AppSupabaseClient) {
  return mutationOptions({
    mutationFn: async (name: string) => {
      await supabase
        .from("materials")
        .delete()
        .eq("name", name)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateMaterials(client, supabase),
  });
}
