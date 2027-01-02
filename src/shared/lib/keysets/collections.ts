import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { avatarStorageUrl, type PublicProfile } from "#/shared/lib/auth/account";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import { applicationOrigin } from "#/shared/lib/metadata";
import { batchQuery, isMissingRowError, retryTransactionRollback } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient, Enums } from "#types/supabase";

/** The name of the symbol that stands for a collection. */
export type CollectionIcon = Enums<"collection_icon">;

export interface Collection {
  id: string;
  /** Identifies the collection in its owner's URLs. */
  shortId: string;
  name: string;
  icon: CollectionIcon;
  shareToken: string | null;
  keysetCount: number;
}

interface CollectionAccount {
  supabase: AppSupabaseClient;
  accountId: string;
}

function collectionsAccountKey(accountId: string) {
  return ["collections", accountId] as const;
}

/** The key of the keysets in collections, whether they're the account's own or shared with it. */
export function collectionKeysetsAccountKey(accountId: string | null) {
  return [keysetQueryRoots.collections, accountId] as const;
}

const sharedCollectionsKey = ["shared-collection"] as const;

/** The public link to a shared collection. */
export function collectionShareUrl(shareToken: string) {
  return new URL(`/collections/${shareToken}`, applicationOrigin).href;
}

export function collectionsOptions({ supabase, accountId }: CollectionAccount) {
  return queryOptions({
    queryKey: [...collectionsAccountKey(accountId), "list"] as const,
    queryFn: async ({ signal }): Promise<Array<Collection>> => {
      const rows = await batchQuery(
        supabase
          .from("collections")
          .select("id, short_id, name, icon, share_token, collection_keysets(count)")
          .eq("user_id", accountId)
          .order("name")
          .order("id"),
        signal,
      );
      return rows.map(({ id, short_id, name, icon, share_token, collection_keysets }) => {
        const keysetCount = collection_keysets[0]?.count;
        if (keysetCount === undefined) throw new Error("Missing collection keyset count");
        return { id, shortId: short_id, name, icon, shareToken: share_token, keysetCount };
      });
    },
  });
}

/** One of the account's own collections, or `null` if it doesn't have one with this short ID. */
export function collectionOptions({ supabase, accountId }: CollectionAccount, shortId: string) {
  return queryOptions({
    queryKey: [...collectionsAccountKey(accountId), "detail", shortId] as const,
    queryFn: async ({ signal }) => {
      const { data } = await supabase
        .from("collections")
        .select("name, icon")
        .eq("user_id", accountId)
        .eq("short_id", shortId)
        .abortSignal(signal)
        .maybeSingle()
        .throwOnError();
      return data;
    },
  });
}

export interface CollectionChoice {
  id: string;
  name: string;
  icon: CollectionIcon;
  shared: boolean;
  /** Whether the collection contains the keyset. */
  selected: boolean;
}

/** The account's collections, each with whether it contains a keyset. */
export function collectionChoicesOptions(
  { supabase, accountId }: CollectionAccount,
  keysetId: string,
) {
  return queryOptions({
    queryKey: [...collectionsAccountKey(accountId), "choices", keysetId] as const,
    queryFn: async ({ signal }): Promise<Array<CollectionChoice>> => {
      const rows = await batchQuery(
        supabase
          .from("collections")
          .select("id, name, icon, share_token, collection_keysets(keyset_id)")
          .eq("user_id", accountId)
          .eq("collection_keysets.keyset_id", keysetId)
          .order("name")
          .order("id"),
        signal,
      );
      return rows.map(({ id, name, icon, share_token, collection_keysets }) => ({
        id,
        name,
        icon,
        shared: share_token !== null,
        selected: collection_keysets.length > 0,
      }));
    },
  });
}

function invalidateCollections(client: QueryClient, accountId: string) {
  return promiseAllKeyed({
    collections: client.invalidateQueries({ queryKey: collectionsAccountKey(accountId) }),
    keysets: client.invalidateQueries({ queryKey: collectionKeysetsAccountKey(accountId) }),
    // Owners can open their own share links, which change with their collections.
    shared: client.invalidateQueries({ queryKey: sharedCollectionsKey }),
  });
}

/** 96 random bits in 16 URL-safe characters, as the token is all that protects a shared collection. */
function createShareToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

type CollectionDetails = Pick<Collection, "name" | "icon">;

interface NewCollection extends CollectionDetails {
  shared: boolean;
}

/**
 * Creates a collection, containing a keyset if one is given. Resolves with its ID, and its share
 * token, or `null` if it's private.
 */
export function createCollection({ supabase, accountId }: CollectionAccount, keysetId?: string) {
  return mutationOptions({
    mutationFn: async ({ name, icon, shared }: NewCollection) => {
      const shareToken = shared ? createShareToken() : null;
      const { data: id } = await supabase
        .rpc("create_collection", {
          p_name: name,
          p_icon: icon,
          p_share_token: shareToken ?? undefined,
          p_keyset_id: keysetId,
        })
        .throwOnError();
      return { id, shareToken };
    },
    onSettled: (_data, _error, _collection, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

/** Changes a collection's name and icon. */
export function updateCollection({ supabase, accountId }: CollectionAccount, id: string) {
  return mutationOptions({
    mutationFn: async ({ name, icon }: CollectionDetails) => {
      await supabase
        .from("collections")
        .update({ name, icon })
        .eq("id", id)
        .select("id")
        .single()
        .throwOnError();
    },
    onSuccess: (_data, _collection, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

/** Deletes a collection, which can be undone for a day. Resolves with `false` if it was already deleted. */
export function deleteCollection({ supabase, accountId }: CollectionAccount) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async ({ id }: Pick<Collection, "id" | "name">) => {
      try {
        await supabase.rpc("delete_collection", { p_id: id }).throwOnError();
        return true;
      } catch (error) {
        // Another tab, or an attempt whose response was lost, deleted it.
        if (isMissingRowError(error)) return false;
        throw error;
      }
    },
    onSuccess: (_data, _collection, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

/** Undoes deleting a collection. Resolves with `false` if it can no longer be restored. */
export function restoreCollection({ supabase, accountId }: CollectionAccount) {
  return mutationOptions({
    retry: retryTransactionRollback,
    mutationFn: async ({ id }: Pick<Collection, "id" | "name">) => {
      try {
        await supabase.rpc("restore_collection", { p_id: id }).throwOnError();
        return true;
      } catch (error) {
        if (!isMissingRowError(error)) throw error;
        // It's visible if another tab, or an attempt whose response was lost, restored it.
        const { data } = await supabase
          .from("collections")
          .select("id")
          .eq("id", id)
          .maybeSingle()
          .throwOnError();
        return data !== null;
      }
    },
    onSuccess: (_data, _collection, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

interface CollectionSharing extends Pick<Collection, "id" | "name"> {
  shared: boolean;
}

/**
 * Gives a collection a share link, or takes it away. Each link has a new token, so one that has
 * stopped working never starts again. A collection that is already shared, such as from another
 * device, keeps its link. Resolves with the current token.
 */
export function setCollectionSharing({ supabase, accountId }: CollectionAccount) {
  return mutationOptions({
    mutationFn: async ({ id, shared }: CollectionSharing) => {
      if (!shared) {
        await supabase
          .from("collections")
          .update({ share_token: null })
          .eq("id", id)
          .select("id")
          .single()
          .throwOnError();
        return null;
      }
      const { data: started } = await supabase
        .from("collections")
        .update({ share_token: createShareToken() })
        .eq("id", id)
        .is("share_token", null)
        .select("share_token")
        .maybeSingle()
        .throwOnError();
      if (started) return started.share_token;
      const { data: existing } = await supabase
        .from("collections")
        .select("share_token")
        .eq("id", id)
        .single()
        .throwOnError();
      if (existing.share_token === null) throw new Error("The collection stopped being shared.");
      return existing.share_token;
    },
    onSuccess: (_token, _collection, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

interface CollectionMembership {
  collectionId: string;
  selected: boolean;
}

async function addToCollection(
  supabase: AppSupabaseClient,
  item: { collection_id: string; keyset_id: string },
) {
  await supabase
    .from("collection_keysets")
    .upsert(item, { onConflict: "collection_id,keyset_id", ignoreDuplicates: true })
    .throwOnError();
}

/** Adds a keyset to a collection, or removes it. */
export function setCollectionMembership(
  { supabase, accountId }: CollectionAccount,
  keysetId: string,
) {
  const { queryKey } = collectionChoicesOptions({ supabase, accountId }, keysetId);
  return mutationOptions({
    mutationFn: async ({ collectionId, selected }: CollectionMembership) => {
      if (selected) {
        await addToCollection(supabase, { collection_id: collectionId, keyset_id: keysetId });
        return;
      }
      await supabase
        .from("collection_keysets")
        .delete()
        .eq("collection_id", collectionId)
        .eq("keyset_id", keysetId)
        .throwOnError();
    },
    // Refetching can fail, which must not make a saved choice look undone.
    onSuccess: (_data, { collectionId, selected }, _result, { client }) => {
      client.setQueryData(queryKey, (choices) =>
        choices?.map((choice) => (choice.id === collectionId ? { ...choice, selected } : choice)),
      );
    },
    onSettled: (_data, _error, _membership, _result, { client }) =>
      invalidateCollections(client, accountId),
  });
}

/** A collection's public details, or `null` if the link has never worked or no longer does. */
export function sharedCollectionOptions(supabase: AppSupabaseClient, shareToken: string) {
  return queryOptions({
    queryKey: [...sharedCollectionsKey, shareToken] as const,
    queryFn: async ({ signal }) => {
      const { data } = await supabase
        .rpc("shared_collection", { p_token: shareToken })
        .select(
          "name, icon, creator_name, creator_avatar_url, creator_avatar_path, creator_avatar_color",
        )
        .abortSignal(signal)
        .maybeSingle()
        .throwOnError();
      if (!data) return null;
      const creator: PublicProfile = {
        name: data.creator_name,
        avatarUrl: data.creator_avatar_path
          ? avatarStorageUrl(data.creator_avatar_path)
          : (data.creator_avatar_url ?? undefined),
        color: data.creator_avatar_color ?? undefined,
      };
      return { name: data.name, icon: data.icon, creator };
    },
  });
}
