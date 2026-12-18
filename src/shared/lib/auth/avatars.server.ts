import type Sharp from "sharp";

import type { AppSupabaseClient } from "#types/supabase";

import { avatarBucket, avatarUploadLimit } from "./account";

const avatarSize = 256;

export class AvatarImageError extends Error {}

/**
 * Loads sharp's native image library when an avatar is processed. The route tree reaches this
 * module from every server render, so a static import would load it on every cold start.
 */
async function loadSharp() {
  const { default: sharp } = await importUntraced<{ default: typeof Sharp }>("sharp");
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

interface RemoveAvatarOptions {
  storage: AppSupabaseClient["storage"];
  path: string;
}

/**
 * Removes one stored avatar, such as the upload a profile change replaced. Removing only that path,
 * rather than every other upload, cannot delete an avatar that a concurrent save has just set.
 */
export async function removeAvatar({ storage, path }: RemoveAvatarOptions) {
  const { error } = await storage.from(avatarBucket).remove([path]);
  if (error) throw error;
}

interface RemoveAvatarsOptions {
  storage: AppSupabaseClient["storage"];
  userId: string;
}

/** Removes all of a user's stored avatars, for example when their account is deleted. */
export async function removeAvatars({ storage, userId }: RemoveAvatarsOptions) {
  const bucket = storage.from(avatarBucket);
  const { data, error } = await bucket.list(userId, { limit: 1000 });
  if (error) throw error;
  const paths = data.map(({ name }) => `${userId}/${name}`);
  if (!paths.length) return;
  const { error: removeError } = await bucket.remove(paths);
  if (removeError) throw removeError;
}

// Experiment only: hides sharp from the function bundler.
function importUntraced<T>(name: string): Promise<T> {
  return import(/* @vite-ignore */ name);
}
