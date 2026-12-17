import { redirect } from "@tanstack/react-router";
import * as v from "valibot";

import { Constants, type Tables, type Enums } from "#types/supabase";

export const roleSchema = v.picklist(Constants.public.Enums.account_role);

export type Role = Enums<"account_role">;

interface AccountSource {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
}

export interface AccountIdentity {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
}

export interface Account extends AccountIdentity {
  metadata: Pick<Tables<"user_metadata">, "avatar_color">;
  roles: Set<Role>;
}

export const editorRoles = new Set(["editor", "admin"] satisfies Array<Role>);

export function canEditKeysets(account: Account | null): boolean {
  return account !== null && !account.roles.isDisjointFrom(editorRoles);
}

export function getAccount({ id, email, userMetadata }: AccountSource): AccountIdentity {
  const avatarValue = userMetadata?.avatar_url;
  const avatarUrl = typeof avatarValue === "string" ? avatarValue.trim() || undefined : undefined;
  const name = [userMetadata?.full_name, userMetadata?.name, userMetadata?.user_name].find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
  if (typeof name === "string") {
    return { id, name: name.trim(), email: email === name.trim() ? undefined : email, avatarUrl };
  }
  return { id, name: email || id, avatarUrl };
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
    first.metadata.avatar_color === second.metadata.avatar_color &&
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
