import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { invalidateCatalogueData } from "#/routes/_signed-in/manage/data/-invalidate";
import { batchQuery } from "#/shared/lib/supabase";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Manufacturer = Tables<"manufacturers"> & {
  keyset_count: number;
  profile_count: number;
};

interface ManufacturerInput {
  name: string;
  country: string | null;
}

export function getAllManufacturers(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["manufacturers", "__all__"],
    queryFn: async ({ signal }) => {
      const manufacturers = await batchQuery(
        supabase
          .from("manufacturers")
          .select("name, country, created_at, keysets(count), profiles(count)")
          .order("name"),
        signal,
      );
      return manufacturers.map(({ keysets, profiles, ...manufacturer }) => {
        const count = keysets[0]?.count;
        if (count === undefined) throw new Error("Missing manufacturer keyset count");
        const profileCount = profiles[0]?.count;
        if (profileCount === undefined) throw new Error("Missing manufacturer profile count");
        return { ...manufacturer, keyset_count: count, profile_count: profileCount };
      });
    },
  });
}

function invalidateManufacturers(client: QueryClient, supabase: AppSupabaseClient) {
  return invalidateCatalogueData(client, {
    queryKeys: [
      getAllManufacturers(supabase).queryKey,
      catalogueFilterOptions(supabase, "manufacturers").queryKey,
      ["profiles"],
    ],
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
