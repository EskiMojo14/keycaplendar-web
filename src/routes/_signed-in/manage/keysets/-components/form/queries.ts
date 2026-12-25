import { noop } from "@tanstack/react-query";
import type { QueryClient, QueryExecuteOptions, QueryKey } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { getColours, getColourSystems } from "#/routes/_signed-in/manage/data/colours/-query";
import { getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { getAllVendors } from "#/routes/_signed-in/manage/data/vendors/-query";
import { getAllProfileOptions } from "#/routes/_signed-in/manage/keysets/-query";
import type { AppSupabaseClient } from "#types/supabase";

interface PreloadKeysetFormOptions {
  queryClient: QueryClient;
  supabase: AppSupabaseClient;
}

/** The option lists every keyset form needs before it can render. */
export function keysetFormQueries(supabase: AppSupabaseClient) {
  return [
    getAllProfileOptions(supabase),
    getAllManufacturers(supabase),
    getAllMaterials(supabase),
    getAllDesigners(supabase),
    getAllVendors(supabase),
    getColours(supabase),
    getColourSystems(supabase),
    catalogueFilterOptions(supabase, "regions"),
  ] as const;
}

/** Starts loading the form's option lists, without waiting for them or reporting failures. */
export function preloadKeysetForm({ queryClient, supabase }: PreloadKeysetFormOptions) {
  function preload<TData, TQueryKey extends QueryKey>(
    options: QueryExecuteOptions<TData, Error, TData, TData, TQueryKey>,
  ) {
    void queryClient.query({ ...options, staleTime: "static" }).catch(noop);
  }

  const [profiles, manufacturers, materials, designers, vendors, colours, colourSystems, regions] =
    keysetFormQueries(supabase);
  preload(profiles);
  preload(manufacturers);
  preload(materials);
  preload(designers);
  preload(vendors);
  preload(colours);
  preload(colourSystems);
  preload(regions);
}
