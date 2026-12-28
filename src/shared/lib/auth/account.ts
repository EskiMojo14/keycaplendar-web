import { redirect } from "@tanstack/react-router";
import * as v from "valibot";

import { sharedEnv } from "#/shared/lib/env";
import { Constants, type Tables, type Enums } from "#types/supabase";

export const roleSchema = v.picklist(Constants.public.Enums.account_role);

export type Role = Enums<"account_role">;

export type AvatarSource = Enums<"avatar_source">;

export type AccountMetadata = Pick<
  Tables<"user_metadata">,
  "avatar_color" | "display_name" | "avatar_source" | "avatar_path" | "profile_reset_at"
>;

export const avatarBucket = "avatars";
/** Below the 4.5 MB of files that fit in a request, which Netlify limits to 6 MB once encoded. */
export const avatarUploadLimit = 4 * 1024 * 1024;
export const displayNameMaxLength = 50;

/** The public URL of an uploaded avatar, from its path in the avatars bucket. */
export function avatarStorageUrl(path: string): string {
  return new URL(`/storage/v1/object/public/${avatarBucket}/${path}`, sharedEnv.VITE_SUPABASE_URL)
    .href;
}

export interface AccountSource {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
  /** The user's own profile choices, which take precedence over their sign-in provider's. */
  metadata?: Pick<AccountMetadata, "display_name" | "avatar_source" | "avatar_path">;
}

export interface ProviderProfile {
  name?: string;
  avatarUrl?: string;
}

export interface AccountIdentity {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  /** The name and avatar from the sign-in provider, used when the user has not chosen their own. */
  provider: ProviderProfile;
}

export interface Account extends AccountIdentity {
  metadata: AccountMetadata;
  roles: Set<Role>;
}

export const editorRoles = new Set(["editor", "admin"] satisfies Array<Role>);

export function canEditKeysets(account: Account | null): boolean {
  return account !== null && !account.roles.isDisjointFrom(editorRoles);
}

function metadataString(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

export function getAccount({ id, email, userMetadata, metadata }: AccountSource): AccountIdentity {
  const provider: ProviderProfile = {
    name: [userMetadata?.full_name, userMetadata?.name, userMetadata?.user_name]
      .map(metadataString)
      .find((value) => value !== undefined),
    avatarUrl: metadataString(userMetadata?.avatar_url),
  };
  let avatarUrl: string | undefined;
  switch (metadata?.avatar_source ?? "provider") {
    case "provider":
      avatarUrl = provider.avatarUrl;
      break;
    case "custom":
      avatarUrl = metadata?.avatar_path ? avatarStorageUrl(metadata.avatar_path) : undefined;
      break;
    case "none":
      break;
  }
  const name = metadata?.display_name ?? provider.name;
  if (name) {
    return { id, name, email: email === name ? undefined : email, avatarUrl, provider };
  }
  return { id, name: email || id, avatarUrl, provider };
}

/** What other people can see of an account. */
export interface PublicProfile {
  /** The name they chose, or `null` if they haven't. Never their sign-in provider's or their email. */
  name: string | null;
  avatarUrl?: string;
  color?: AccountMetadata["avatar_color"];
}

/** An account's profile as other people see it. Matches the `shared_collection` database function. */
export function publicProfile({
  metadata,
  avatarUrl,
}: Pick<Account, "metadata" | "avatarUrl">): PublicProfile {
  return {
    name: metadata.display_name,
    avatarUrl,
    color: metadata.avatar_color,
  };
}

/** Whether two reads describe the same signed-in state, including identity details and roles. */
export function isSameAccount(first: Account | null, second: Account | null): boolean {
  if (first === second) return true;
  if (!first || !second) return false;
  return (
    first.id === second.id &&
    first.name === second.name &&
    first.email === second.email &&
    first.avatarUrl === second.avatarUrl &&
    first.provider.name === second.provider.name &&
    first.provider.avatarUrl === second.provider.avatarUrl &&
    first.metadata.avatar_color === second.metadata.avatar_color &&
    first.metadata.display_name === second.metadata.display_name &&
    first.metadata.avatar_source === second.metadata.avatar_source &&
    first.metadata.avatar_path === second.metadata.avatar_path &&
    first.metadata.profile_reset_at === second.metadata.profile_reset_at &&
    first.roles.size === second.roles.size &&
    first.roles.isSubsetOf(second.roles)
  );
}

/**
 * Redirect the user to the sign-in page if they are not signed in.
 */
export function ensureSignedIn(
  account: Account | null,
  redirectHref?: string,
): asserts account is Account {
  if (!account) {
    throw redirect({ to: "/sign-in", search: { redirect: redirectHref } });
  }
}

/**
 * Redirect the user to the home page if they do not have the required role.
 */
export function ensureRole(account: Account, role: Role): void;
/**
 * Redirect the user to the home page if they do not have the required role.
 */
export function ensureRole(account: Account, roles: Set<Role>): void;
export function ensureRole(account: Account, roles: Role | Set<Role>) {
  if (typeof roles === "string") {
    roles = new Set([roles]);
  }
  if (account.roles.isDisjointFrom(roles)) {
    throw redirect({ to: "/{-$tab}" });
  }
}
