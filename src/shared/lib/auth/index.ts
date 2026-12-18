import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { withSupabaseAdmin } from "#/shared/lib/supabase";
import type { AppSupabaseClient } from "#types/supabase";

import { getAccount } from "./account";
import { removeAvatars } from "./avatars.server";
import { requireCurrentUser, withCurrentUser } from "./current-user";

export const getCurrentAccountFn = createServerFn({ method: "GET" })
  .middleware([withCurrentUser])
  .handler(async ({ context }) => {
    const claims = context.currentUser;
    if (!claims) return null;
    const { data: metadata, error } = await context.supabase
      .from("user_metadata")
      .select("avatar_color, display_name, avatar_source, avatar_path, profile_reset_at")
      .eq("user_id", claims.sub)
      .single();
    if (error) throw error;
    const account = getAccount({
      id: claims.sub,
      email: claims.email,
      userMetadata: claims.user_metadata,
      metadata,
    });
    const { data: roles, error: rolesError } = await context.supabase.rpc("current_roles");
    if (rolesError) throw rolesError;
    return { ...account, metadata, roles: new Set(roles) };
  });

export const getCurrentAccount = () =>
  queryOptions({
    queryKey: ["currentAccount"],
    queryFn: ({ signal }) => getCurrentAccountFn({ signal }),
    staleTime: 60 * 1000, // 60 seconds
  });

/** The account is already gone, so a storage failure is logged rather than reported. */
async function removeDeletedUserAvatars(supabaseAdmin: AppSupabaseClient, userId: string) {
  try {
    await removeAvatars({ storage: supabaseAdmin.storage, userId });
  } catch (error) {
    console.error("Could not remove a deleted account's avatars.", error);
  }
}

export type AccountDeletionResult = { status: "deleted" } | { status: "last-admin" };

export const deleteCurrentAccountFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .handler(async ({ context }): Promise<AccountDeletionResult> => {
    const userId = context.currentUser.sub;

    const { data: isLastAdmin, error: lastAdminError } =
      await context.supabase.rpc("is_last_admin");
    if (lastAdminError) throw lastAdminError;
    if (isLastAdmin) return { status: "last-admin" };

    // Sign out while the user still exists so the response clears this browser's session cookies;
    // global scope also revokes refresh tokens on other devices.
    const { error: signOutError } = await context.supabase.auth.signOut({ scope: "global" });
    if (signOutError) throw signOutError;

    const { error: deleteError } = await context.supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteError) throw deleteError;
    await removeDeletedUserAvatars(context.supabaseAdmin, userId);
    return { status: "deleted" };
  });

export const deleteCurrentAccount = () =>
  mutationOptions({
    mutationFn: deleteCurrentAccountFn,
    onSuccess: (result, _variables, _onMutateResult, { client }) => {
      if (result.status === "deleted") {
        client.removeQueries({ queryKey: getCurrentAccount().queryKey });
      }
    },
  });

export const deleteUserFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ context, data }): Promise<AccountDeletionResult> => {
    const { data: roles, error: rolesError } = await context.supabase.rpc("current_roles");
    if (rolesError) throw rolesError;
    if (!roles.includes("admin")) throw new Response("Admin access required", { status: 403 });

    if (data.userId === context.currentUser.sub) {
      const { data: isLastAdmin, error: lastAdminError } =
        await context.supabase.rpc("is_last_admin");
      if (lastAdminError) throw lastAdminError;
      if (isLastAdmin) return { status: "last-admin" };

      const { error: signOutError } = await context.supabase.auth.signOut({ scope: "global" });
      if (signOutError) throw signOutError;
    }

    const { error } = await context.supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw error;
    await removeDeletedUserAvatars(context.supabaseAdmin, data.userId);
    return { status: "deleted" };
  });
