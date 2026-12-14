import { createEntityAdapter } from "@reduxjs/toolkit";
import { queryOptions, mutationOptions, type QueryClient } from "@tanstack/react-query";

import { catalogueFilterOptions } from "#/routes/(keysets)/(explore)/-queries";
import { isKeysetFamilyQuery } from "#/shared/lib/keyset-query-keys";
import { batchQuery } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Profile = Tables<"profiles"> & { keyset_count: number };
type ProfileInput = Pick<
  Profile,
  "name" | "cherry" | "default_manufacturer" | "default_material" | "default_sculpt"
>;

const profileAdapter = createEntityAdapter({
  selectId: (profile: Profile) => profile.name,
});

export const profileSelectors = profileAdapter.getSelectors();

export const getAllProfiles = (supabase: AppSupabaseClient) =>
  queryOptions({
    queryKey: ["profiles", "__all__"],
    queryFn: async ({ signal }) => {
      const profileRows = await batchQuery(
        supabase.from("profiles").select("*, keysets(count)").order("name"),
        signal,
      );
      const profiles = profileRows.map(({ keysets, ...profile }) => {
        const count = keysets?.[0]?.count ?? 0;
        if (count === undefined) throw new Error("Missing profile keyset count");
        return { ...profile, keyset_count: count };
      });
      return profileAdapter.getInitialState(undefined, profiles);
    },
  });

async function invalidateProfiles(client: QueryClient, supabase: AppSupabaseClient) {
  await promiseAllKeyed({
    profiles: client.invalidateQueries({ queryKey: getAllProfiles(supabase).queryKey }),
    filters: client.invalidateQueries({
      queryKey: catalogueFilterOptions(supabase, "profiles").queryKey,
    }),
    materials: client.invalidateQueries({ queryKey: ["materials"] }),
    manufacturers: client.invalidateQueries({ queryKey: ["manufacturers"] }),
  });
}

export const saveProfile = (supabase: AppSupabaseClient, currentName?: string) =>
  mutationOptions({
    mutationFn: async (profile: ProfileInput) => {
      if (currentName === undefined) {
        await supabase.from("profiles").insert(profile).throwOnError();
        return;
      }
      await supabase
        .from("profiles")
        .update(profile)
        .eq("name", currentName)
        .select("name")
        .single()
        .throwOnError();
    },
    onSuccess: async (_data, _profile, _result, { client }) => {
      if (currentName === undefined) {
        await invalidateProfiles(client, supabase);
        return;
      }
      await promiseAllKeyed({
        profiles: invalidateProfiles(client, supabase),
        keysets: client.invalidateQueries({
          predicate: isKeysetFamilyQuery,
        }),
      });
    },
  });

export const deleteProfile = (supabase: AppSupabaseClient) =>
  mutationOptions({
    mutationFn: async (name: string) => {
      const { data } = await supabase.from("profiles").delete().eq("name", name).throwOnError();
      return data;
    },
    onSuccess: (_data, _name, _result, { client }) => invalidateProfiles(client, supabase),
  });
