import { createEntityAdapter } from "@reduxjs/toolkit";
import { queryOptions, mutationOptions, type QueryClient } from "@tanstack/react-query";

import {
  catalogueFilterOptions,
  exploreKeysetsAccountKey,
} from "#/routes/(keysets)/(explore)/-queries";
import { keysetDetailOptions } from "#/routes/(keysets)/keysets/-detail-query";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Tables, TablesInsert, TablesUpdate } from "#types/supabase";

export type Profile = Tables<"profiles"> & { keyset_count: number };

const profileAdapter = createEntityAdapter({
  selectId: (profile: Profile) => profile.name,
});

export const profileSelectors = profileAdapter.getSelectors();

export const getAllProfiles = (supabase: AppSupabaseClient) =>
  queryOptions({
    queryKey: ["profiles", "__all__"],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*, keysets(count)")
        .order("name")
        .throwOnError();
      const profiles = data.map(({ keysets, ...profile }) => {
        const count = keysets[0]?.count;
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
  });
}

export const createProfile = (supabase: AppSupabaseClient) =>
  mutationOptions({
    mutationFn: async (profile: TablesInsert<"profiles">) => {
      const { data } = await supabase.from("profiles").insert(profile).throwOnError();
      return data;
    },
    onSuccess: (_data, _profile, _result, { client }) => invalidateProfiles(client, supabase),
  });

export const updateProfile = (supabase: AppSupabaseClient, currentName: string) =>
  mutationOptions({
    mutationFn: async (profile: TablesUpdate<"profiles">) => {
      const { data } = await supabase
        .from("profiles")
        .update(profile)
        .eq("name", currentName)
        .select("name")
        .single()
        .throwOnError();
      return data;
    },
    onSuccess: async (_data, _profile, _result, { client }) => {
      const keysetQueryNames = [
        exploreKeysetsAccountKey(null)[0],
        keysetSearchAccountKey(null)[0],
        savedSetsAccountKey("")[0],
        keysetDetailOptions(supabase, "").queryKey[0],
      ];
      await promiseAllKeyed({
        profiles: invalidateProfiles(client, supabase),
        keysets: client.invalidateQueries({
          predicate: (query) => keysetQueryNames.some((name) => query.queryKey[0] === name),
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
