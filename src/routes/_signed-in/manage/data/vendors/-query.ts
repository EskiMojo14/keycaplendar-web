import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import {
  catalogueFilterOptions,
  exploreKeysetsAccountKey,
} from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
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
    queryFn: async ({ signal }) => {
      const vendors: Array<Vendor> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("vendors")
          .select("name, country, created_at, listings(count)")
          .order("name")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        vendors.push(...data);
        if (data.length < batchSize) return vendors;
      }
    },
  });
}

async function invalidateVendors(client: QueryClient, supabase: AppSupabaseClient) {
  const keysetQueryNames = [
    exploreKeysetsAccountKey(null)[0],
    keysetSearchAccountKey(null)[0],
    savedSetsAccountKey("")[0],
    keysetDetailOptions(supabase, "").queryKey[0],
  ];
  await promiseAllKeyed({
    vendors: client.invalidateQueries({ queryKey: getAllVendors(supabase).queryKey }),
    filter: client.invalidateQueries({
      queryKey: catalogueFilterOptions(supabase, "vendors").queryKey,
    }),
    regions: client.invalidateQueries({
      queryKey: catalogueFilterOptions(supabase, "regions").queryKey,
    }),
    keysets: client.invalidateQueries({
      predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
    }),
  });
}

export function saveVendor(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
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
