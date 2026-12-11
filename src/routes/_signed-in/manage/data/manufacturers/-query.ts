import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { exploreKeysetsAccountKey } from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Manufacturer = Tables<"manufacturers"> & { keyset_count: number };

interface ManufacturerInput {
  name: string;
  country: string | null;
}

export function getAllManufacturers(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["manufacturers", "__all__"],
    queryFn: async ({ signal }) => {
      const manufacturers: Array<Manufacturer> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("manufacturers")
          .select("name, country, created_at, keysets(count)")
          .order("name")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        const page = data.map(({ keysets, ...manufacturer }) => {
          const count = keysets[0]?.count;
          if (count === undefined) throw new Error("Missing manufacturer keyset count");
          return { ...manufacturer, keyset_count: count };
        });
        manufacturers.push(...page);
        if (data.length < batchSize) return manufacturers;
      }
    },
  });
}

async function invalidateManufacturers(client: QueryClient, supabase: AppSupabaseClient) {
  const keysetQueryNames = [
    exploreKeysetsAccountKey(null)[0],
    keysetSearchAccountKey(null)[0],
    savedSetsAccountKey("")[0],
    keysetDetailOptions(supabase, "").queryKey[0],
  ];
  await promiseAllKeyed({
    manufacturers: client.invalidateQueries({ queryKey: getAllManufacturers(supabase).queryKey }),
    keysets: client.invalidateQueries({
      predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
    }),
  });
}

export function saveManufacturer(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    mutationFn: async (manufacturer: ManufacturerInput) => {
      if (original === undefined) {
        await supabase.from("manufacturers").insert(manufacturer).throwOnError();
        return;
      }
      await supabase
        .from("manufacturers")
        .update(manufacturer)
        .eq("name", original)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _manufacturer, _result, { client }) =>
      invalidateManufacturers(client, supabase),
  });
}

export function deleteManufacturer(supabase: AppSupabaseClient) {
  return mutationOptions({
    mutationFn: async (name: string) => {
      await supabase
        .from("manufacturers")
        .delete()
        .eq("name", name)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateManufacturers(client, supabase),
  });
}
