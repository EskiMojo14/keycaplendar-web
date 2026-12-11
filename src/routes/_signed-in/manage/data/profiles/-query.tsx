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
import type { AppSupabaseClient, Tables } from "#types/supabase";

export type Profile = Tables<"profiles"> & { keyset_count: number };

const profileAdapter = createEntityAdapter({
  selectId: (profile: Profile) => profile.name,
});

export const profileSelectors = profileAdapter.getSelectors();

export const getAllProfiles = (supabase: AppSupabaseClient) =>
  queryOptions({
    queryKey: ["profiles", "__all__"],
    queryFn: async ({ signal }) => {
      const profiles: Array<Profile> = [];
      const batchSize = 1000;
      for (let offset = 0; ; offset += batchSize) {
        const { data } = await supabase
          .from("profiles")
          .select("*, keysets(count)")
          .order("name")
          .range(offset, offset + batchSize - 1)
          .abortSignal(signal)
          .throwOnError();
        const batch = data.map(({ keysets, ...profile }) => {
          const count = keysets[0]?.count;
          if (count === undefined) throw new Error("Missing profile keyset count");
          return { ...profile, keyset_count: count };
        });
        profiles.push(...batch);
        if (data.length < batchSize) return profileAdapter.getInitialState(undefined, profiles);
      }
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

export const saveProfile = (supabase: AppSupabaseClient, currentName?: string) =>
  mutationOptions({
    mutationFn: async (profile: Pick<Profile, "name" | "cherry">) => {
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
