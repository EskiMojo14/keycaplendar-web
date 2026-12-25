import { redirect } from "@tanstack/react-router";

const reloadKey = (slug: string) => `updates-reload:${slug}`;

interface OutdatedPostOptions {
  slug: string;
  /** Whether the post is only being preloaded, such as when hovering over its link. */
  preload: boolean;
  /** Why the post's body couldn't load. */
  error: unknown;
}

/**
 * A tab opened before a deploy lists new posts, but its bundles don't have their bodies. Throws a
 * redirect that loads the post as a document, or `error` if that has already been tried.
 */
export function reloadOutdatedPost({ slug, preload, error }: OutdatedPostOptions): never {
  if (typeof window === "undefined") throw error;
  if (sessionStorage.getItem(reloadKey(slug))) throw error;
  // Preloads ignore this redirect, so they mustn't use up the attempt.
  if (!preload) sessionStorage.setItem(reloadKey(slug), "1");
  throw redirect({ to: "/updates/$slug", params: { slug }, reloadDocument: true });
}

/** Lets a post reload again after a later deploy, once its body has loaded. */
export function clearPostReload(slug: string) {
  if (typeof window !== "undefined") sessionStorage.removeItem(reloadKey(slug));
}
