import { mutationOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { getCurrentAccount } from "#/shared/lib/auth";
import { withSupabaseAdmin } from "#/shared/lib/supabase";
import { Constants } from "#types/supabase";

import { avatarBucket, displayNameMaxLength } from "./account";
import { AvatarImageError, normaliseAvatar, removeAvatars, uploadAvatar } from "./avatars.server";
import { requireCurrentUser } from "./current-user";

export const displayNameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(displayNameMaxLength),
  v.regex(/^\P{Cc}*$/u),
  v.transform((name) => name || null),
);

const profileRequestSchema = v.object({
  displayName: displayNameSchema,
  avatarSource: v.picklist(Constants.public.Enums.avatar_source),
  // Browsers submit an empty file when an optional file input has no selection.
  avatar: v.pipe(
    v.nullish(v.file()),
    v.transform((file) => (file?.size ? file : null)),
  ),
});

export type ProfileUpdateResult = { status: "saved" } | { status: "invalid-image" };

/**
 * Saves the current user's display name and avatar choice. A `custom` source with a new file
 * replaces the uploaded avatar; without one it keeps the existing upload.
 */
export const updateProfileFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .validator((body: FormData) =>
    v.parse(profileRequestSchema, {
      displayName: body.get("display_name") ?? "",
      avatarSource: body.get("avatar_source"),
      avatar: body.get("avatar"),
    }),
  )
  .handler(async ({ context, data }): Promise<ProfileUpdateResult> => {
    const userId = context.currentUser.sub;
    const { storage } = context.supabaseAdmin;

    let uploadedPath: string | null = null;
    if (data.avatarSource === "custom" && data.avatar) {
      let bytes: Buffer;
      try {
        bytes = await normaliseAvatar(data.avatar);
      } catch (error) {
        if (error instanceof AvatarImageError) return { status: "invalid-image" };
        throw error;
      }
      uploadedPath = await uploadAvatar({ storage, userId, bytes });
    }

    // Row-level security and column grants limit this to the caller's own profile fields.
    const { data: saved, error } = await context.supabase
      .from("user_metadata")
      .update({
        display_name: data.displayName,
        avatar_source: data.avatarSource,
        // Saving a profile also acknowledges any earlier reset by an admin.
        profile_reset_at: null,
        ...((data.avatarSource !== "custom" || uploadedPath) && { avatar_path: uploadedPath }),
      })
      .eq("user_id", userId)
      .select("avatar_path")
      .single();
    if (error) {
      if (uploadedPath) {
        const { error: removeError } = await storage.from(avatarBucket).remove([uploadedPath]);
        if (removeError) console.error("Could not remove an unused avatar.", removeError);
      }
      throw error;
    }

    try {
      await removeAvatars({ storage, userId, keep: saved.avatar_path });
    } catch (removeError) {
      console.error("Could not remove previous avatars.", removeError);
    }
    return { status: "saved" };
  });

export const updateProfile = () =>
  mutationOptions({
    mutationFn: updateProfileFn,
    onSuccess: async (result, _variables, _onMutateResult, { client }) => {
      if (result.status === "saved") {
        // The router awaits invalidated data on its next load; see `queryWithBackgroundRefresh`.
        await client.invalidateQueries({
          queryKey: getCurrentAccount().queryKey,
          refetchType: "none",
        });
      }
    },
  });

/**
 * Lets an admin restore a user's provider name and picture, for example to moderate them. The
 * RPC checks the caller is an admin before the user's uploaded avatars are removed.
 */
export const resetUserProfileFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("admin_reset_user_profile", {
      p_user_id: data.userId,
    });
    if (error) throw error;
    try {
      await removeAvatars({ storage: context.supabaseAdmin.storage, userId: data.userId });
    } catch (removeError) {
      console.error("Could not remove a reset profile's avatars.", removeError);
    }
  });
