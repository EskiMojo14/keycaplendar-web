import type { Tables } from "#types/supabase";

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
  roles: Array<string>;
}

export function canEditKeysets(account: Account | null): boolean {
  return account?.roles.some((role) => role === "editor" || role === "admin") ?? false;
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
