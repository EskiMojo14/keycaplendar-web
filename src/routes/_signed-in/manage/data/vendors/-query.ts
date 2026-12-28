import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { invalidateCatalogueData } from "#/routes/_signed-in/manage/data/-invalidate";
import { getAllRegions } from "#/routes/_signed-in/manage/data/regions/-query";
import { batchQuery, retryTransactionRollback } from "#/shared/lib/supabase";
import type { AppSupabaseClient, Database } from "#types/supabase";

export type Vendor = Database["public"]["Tables"]["vendors"]["Row"] & {
  listings: Array<{ count: number }>;
};

export interface VendorInput {
  name: string;
  country: string | null;
}

export function getAllVendors(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["vendors", "__all__"],
    queryFn: async ({ signal }) =>
      batchQuery(
        supabase.from("vendors").select("name, country, created_at, listings(count)").order("name"),
        signal,
      ),
  });
}

function invalidateVendors(client: QueryClient, supabase: AppSupabaseClient) {
  return invalidateCatalogueData(client, {
    queryKeys: [
      getAllVendors(supabase).queryKey,
      catalogueFilterOptions(supabase, "vendors").queryKey,
      catalogueFilterOptions(supabase, "regions").queryKey,
      getAllRegions(supabase).queryKey,
    ],
  });
}

export function saveVendor(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (vendor: VendorInput) => {
      if (original === undefined) {
        await supabase.from("vendors").insert(vendor).throwOnError();
        return;
      }
      await supabase
        .from("vendors")
        .update(vendor)
        .eq("name", original)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _vendor, _result, { client }) => invalidateVendors(client, supabase),
  });
}

export function deleteVendor(supabase: AppSupabaseClient) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (name: string) => {
      await supabase
        .from("vendors")
        .delete()
        .eq("name", name)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateVendors(client, supabase),
  });
}
