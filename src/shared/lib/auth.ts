import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { getAccount } from "./account";
import { signedInFromClaims } from "./auth-claims";
import { createSupabaseServerFn, withSupabase, withSupabaseAdmin } from "./supabase";

export const getCurrentAccount = createSupabaseServerFn({ method: "GET" }).handler(
  async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const result = await context.supabase.auth.getClaims();
    if (!signedInFromClaims(result) || !result.data) return null;
    const { claims } = result.data;
    const account = getAccount({
      id: claims.sub,
      email: claims.email,
      userMetadata: claims.user_metadata,
    });
    const { data: metadata, error } = await context.supabase
      .from("user_metadata")
      .select("avatar_color")
      .eq("user_id", claims.sub)
      .single();
    if (error) throw error;
    return { ...account, metadata };
  },
);

export type AccountDeletionResult = { status: "deleted" } | { status: "last-admin" };

export const deleteCurrentAccount = createServerFn({ method: "POST" })
  .middleware([withSupabase, withSupabaseAdmin])
  .handler(async ({ context }): Promise<AccountDeletionResult> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const claimsResult = await context.supabase.auth.getClaims();
    if (!signedInFromClaims(claimsResult) || !claimsResult.data) {
      throw new Error("Cannot delete an account without a signed-in user.");
    }
    const userId = claimsResult.data.claims.sub;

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
    return { status: "deleted" };
  });
