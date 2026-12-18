import { mutationOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { getCurrentAccount } from "#/shared/lib/auth";
import { withSupabaseAdmin } from "#/shared/lib/supabase";
import { Constants } from "#types/supabase";

import { avatarBucket, displayNameMaxLength } from "./account";
import { AvatarImageError, normaliseAvatar, removeAvatar, uploadAvatar } from "./avatars.server";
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

export type ProfileUpdateResult =
  | { status: "saved" }
  | { status: "invalid-image" }
  /** A `custom` source was chosen without a new file, but the profile has no stored upload. */
  | { status: "missing-image" };

/** Whether an update broke the rule that only a `custom` source has a stored avatar path. */
const isAvatarPathCheckViolation = (error: { code: string; message: string }) =>
  error.code === "23514" && error.message.includes("user_metadata_avatar_path_check");

/**
 * Saves the current user's display name and avatar choice. A `custom` source with a new file
 * replaces the uploaded avatar; without one it keeps the existing upload, if there still is one.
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

    // Only the avatar this save replaces is removed afterwards. A concurrent save may leave its
    // own replaced upload behind, but cannot remove the avatar the profile ends up using.
    const { data: previous, error: previousError } = await context.supabase
      .from("user_metadata")
      .select("avatar_path")
      .eq("user_id", userId)
      .single();
    if (previousError) throw previousError;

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
      // For example, an admin reset the profile while the dialog still offered the old upload.
      if (isAvatarPathCheckViolation(error)) return { status: "missing-image" };
      throw error;
    }

    if (previous.avatar_path && previous.avatar_path !== saved.avatar_path) {
      try {
        await removeAvatar({ storage, path: previous.avatar_path });
      } catch (removeError) {
        console.error("Could not remove the previous avatar.", removeError);
      }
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
 * RPC checks the caller is an admin before the user's uploaded avatar is removed.
 */
export const resetUserProfileFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ context, data }) => {
    const { storage } = context.supabaseAdmin;
    // Remove only the avatar the reset clears, so an upload saved after it is kept.
    const { data: previous, error: previousError } = await context.supabaseAdmin
      .from("user_metadata")
      .select("avatar_path")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (previousError) throw previousError;

    const { error } = await context.supabase.rpc("admin_reset_user_profile", {
      p_user_id: data.userId,
    });
    if (error) throw error;
    if (!previous?.avatar_path) return;
    try {
      await removeAvatar({ storage, path: previous.avatar_path });
    } catch (removeError) {
      console.error("Could not remove a reset profile's avatar.", removeError);
    }
  });
