import type { AppSupabaseClient } from "#types/supabase";

import { avatarBucket, avatarUploadLimit } from "./account";

const avatarSize = 256;

export class AvatarImageError extends Error {}

/**
 * Loads sharp's native image library when an avatar is processed. The route tree reaches this
 * module from every server render, so a static import would load it on every cold start.
 */
async function loadSharp() {
  const { default: sharp } = await import("sharp");
  return sharp;
}

/**
 * Crops an uploaded image to a square WebP avatar. Re-encoding also drops embedded metadata, such
 * as camera location, and only the first frame of an animation is kept.
 */
export async function normaliseAvatar(file: File): Promise<Buffer> {
  if (file.size > avatarUploadLimit) throw new AvatarImageError("Avatar exceeds the size limit.");
  const sharp = await loadSharp();
  try {
    return await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(avatarSize, avatarSize, { fit: "cover", position: "attention" })
      .webp({ quality: 85 })
      .toBuffer();
  } catch (error) {
    throw new AvatarImageError("Avatar could not be decoded.", { cause: error });
  }
}

interface UploadAvatarOptions {
  storage: AppSupabaseClient["storage"];
  userId: string;
  bytes: Buffer;
}

export async function uploadAvatar({ storage, userId, bytes }: UploadAvatarOptions) {
  const path = `${userId}/${crypto.randomUUID()}.webp`;
  const { error } = await storage.from(avatarBucket).upload(path, bytes, {
    contentType: "image/webp",
    // Each upload has a new path, so the public URL can be cached indefinitely.
    cacheControl: "31536000",
  });
  if (error) throw error;
  return path;
}

interface RemoveAvatarsOptions {
  storage: AppSupabaseClient["storage"];
  userId: string;
  /** A path to retain, such as the avatar the profile currently uses. */
  keep?: string | null;
}

/** Removes a user's stored avatars, except `keep`. */
export async function removeAvatars({ storage, userId, keep }: RemoveAvatarsOptions) {
  const bucket = storage.from(avatarBucket);
  const { data, error } = await bucket.list(userId, { limit: 1000 });
  if (error) throw error;
  const paths = data.map(({ name }) => `${userId}/${name}`).filter((path) => path !== keep);
  if (!paths.length) return;
  const { error: removeError } = await bucket.remove(paths);
  if (removeError) throw removeError;
}
