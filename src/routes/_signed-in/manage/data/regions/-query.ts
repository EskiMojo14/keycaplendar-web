import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { invalidateCatalogueData } from "#/routes/_signed-in/manage/data/-invalidate";
import { batchQuery, retryTransactionRollback } from "#/shared/lib/supabase";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Region = Tables<"regions"> & { listing_count: number };

export function getAllRegions(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["regions", "__all__"],
    queryFn: async ({ signal }) => {
      const regionRows = await batchQuery(
        supabase.from("regions").select("name, created_at, listing_regions(count)").order("name"),
        signal,
      );
      return regionRows.map(({ listing_regions, ...region }) => {
        const listingCount = listing_regions[0]?.count;
        if (listingCount === undefined) throw new Error("Missing region usage count");
        return { ...region, listing_count: listingCount };
      });
    },
  });
}

function invalidateRegions(client: QueryClient, supabase: AppSupabaseClient) {
  return invalidateCatalogueData(client, {
    queryKeys: [
      getAllRegions(supabase).queryKey,
      catalogueFilterOptions(supabase, "regions").queryKey,
    ],
  });
}

export function saveRegion(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (region: { name: string }) => {
      if (original === undefined) {
        await supabase.from("regions").insert(region).throwOnError();
        return;
      }
      await supabase
        .from("regions")
        .update(region)
        .eq("name", original)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _region, _result, { client }) => invalidateRegions(client, supabase),
  });
}

export function deleteRegion(supabase: AppSupabaseClient) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (name: string) => {
      await supabase
        .from("regions")
        .delete()
        .eq("name", name)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateRegions(client, supabase),
  });
}
