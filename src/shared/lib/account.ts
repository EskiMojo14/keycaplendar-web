interface AccountIdentity {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
}

export interface Account {
  name: string;
  email?: string;
  avatarUrl?: string;
}

export function getAccount({ id, email, userMetadata }: AccountIdentity): Account {
  const avatarValue = userMetadata?.avatar_url;
  const avatarUrl = typeof avatarValue === "string" ? avatarValue.trim() || undefined : undefined;
  const name = [userMetadata?.full_name, userMetadata?.name, userMetadata?.user_name].find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
  if (typeof name === "string") {
    return { name: name.trim(), email: email === name.trim() ? undefined : email, avatarUrl };
  }
  return { name: email || id, avatarUrl };
}
