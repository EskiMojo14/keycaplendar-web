import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { invalidateCatalogueData } from "#/routes/_signed-in/manage/data/-invalidate";
import { batchQuery } from "#/shared/lib/supabase";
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

function invalidateMaterials(client: QueryClient, supabase: AppSupabaseClient) {
  return invalidateCatalogueData(client, {
    queryKeys: [
      getAllMaterials(supabase).queryKey,
      catalogueFilterOptions(supabase, "materials").queryKey,
      ["profiles"],
    ],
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
