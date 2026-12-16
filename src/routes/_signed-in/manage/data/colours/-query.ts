import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueColourOptions } from "#/routes/(keysets)/(explore)/-queries";
import { isKeysetFamilyQuery } from "#/shared/lib/keyset-query-keys";
import { batchQuery, retryTransactionRollback } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type ColourSystem = Tables<"color_systems">;
export type Colour = Tables<"colors">;

export function getColourSystems(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["colour-systems", "__all__"],
    queryFn: async ({ signal }) =>
      batchQuery(supabase.from("color_systems").select("*").order("name"), signal),
  });
}

export function getColours(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["colours", "__all__"],
    queryFn: async ({ signal }) =>
      batchQuery(supabase.from("colors").select("*").order("system_name").order("code"), signal),
  });
}

async function invalidateColours(client: QueryClient, supabase: AppSupabaseClient) {
  await promiseAllKeyed({
    systems: client.invalidateQueries({ queryKey: getColourSystems(supabase).queryKey }),
    colours: client.invalidateQueries({ queryKey: getColours(supabase).queryKey }),
    filters: client.invalidateQueries({ queryKey: catalogueColourOptions(supabase).queryKey }),
    keysets: client.invalidateQueries({
      predicate: isKeysetFamilyQuery,
    }),
  });
}

export function saveColourSystem(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (name: string) => {
      if (original === undefined) {
        await supabase.from("color_systems").insert({ name }).throwOnError();
      } else {
        await supabase
          .from("color_systems")
          .update({ name })
          .eq("name", original)
          .select("name")
          .single()
          .throwOnError();
      }
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateColours(client, supabase),
  });
}

export interface ColourInput {
  system_name: string;
  code: string;
  hex: string | null;
}

export function saveColour(supabase: AppSupabaseClient, original?: Colour) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (colour: ColourInput) => {
      if (original === undefined) {
        await supabase.from("colors").insert(colour).throwOnError();
      } else {
        await supabase
          .from("colors")
          .update(colour)
          .eq("system_name", original.system_name)
          .eq("code", original.code)
          .select("code")
          .single()
          .throwOnError();
      }
    },
    onSuccess: (_data, _colour, _result, { client }) => invalidateColours(client, supabase),
  });
}

export function deleteColourSystem(supabase: AppSupabaseClient) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (name: string) => {
      await supabase
        .from("color_systems")
        .delete()
        .eq("name", name)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateColours(client, supabase),
  });
}

export function deleteColour(supabase: AppSupabaseClient) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async (colour: Colour) => {
      await supabase
        .from("colors")
        .delete()
        .eq("system_name", colour.system_name)
        .eq("code", colour.code)
        .select("code")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _colour, _result, { client }) => invalidateColours(client, supabase),
  });
}
