import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { exploreKeysetsAccountKey } from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type ColourSystem = Tables<"color_systems">;
export type Colour = Tables<"colors">;

export function getColourSystems(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["colour-systems", "__all__"],
    queryFn: async ({ signal }) => {
      const systems: Array<ColourSystem> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("color_systems")
          .select("*")
          .order("name")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        systems.push(...data);
        if (data.length < batchSize) return systems;
      }
    },
  });
}

export function getColours(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["colours", "__all__"],
    queryFn: async ({ signal }) => {
      const colours: Array<Colour> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("colors")
          .select("*")
          .order("system_name")
          .order("code")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        colours.push(...data);
        if (data.length < batchSize) return colours;
      }
    },
  });
}

async function invalidateColours(client: QueryClient, supabase: AppSupabaseClient) {
  const keysetQueryNames = [
    exploreKeysetsAccountKey(null)[0],
    keysetSearchAccountKey(null)[0],
    savedSetsAccountKey("")[0],
    keysetDetailOptions(supabase, "").queryKey[0],
  ];
  await promiseAllKeyed({
    systems: client.invalidateQueries({ queryKey: getColourSystems(supabase).queryKey }),
    colours: client.invalidateQueries({ queryKey: getColours(supabase).queryKey }),
    keysets: client.invalidateQueries({
      predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
    }),
  });
}

export function saveColourSystem(supabase: AppSupabaseClient, original?: string) {
  return mutationOptions({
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
