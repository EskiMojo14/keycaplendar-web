import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { exploreKeysetsAccountKey } from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Material = Tables<"materials"> & { keyset_count: number };

export function getAllMaterials(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["materials", "__all__"],
    queryFn: async ({ signal }) => {
      const materials: Array<Material> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("materials")
          .select("name, created_at, keysets(count)")
          .order("name")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        const page = data.map(({ keysets, ...material }) => ({
          ...material,
          keyset_count: keysets[0]?.count ?? 0,
        }));
        materials.push(...page);
        if (data.length < batchSize) return materials;
      }
    },
  });
}

async function invalidateMaterials(client: QueryClient, supabase: AppSupabaseClient) {
  const keysetQueryNames = [
    exploreKeysetsAccountKey(null)[0],
    keysetSearchAccountKey(null)[0],
    savedSetsAccountKey("")[0],
    keysetDetailOptions(supabase, "").queryKey[0],
  ];
  await promiseAllKeyed({
    materials: client.invalidateQueries({ queryKey: getAllMaterials(supabase).queryKey }),
    keysets: client.invalidateQueries({
      predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
    }),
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
