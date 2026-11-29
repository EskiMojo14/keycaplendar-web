interface AccountIdentity {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
}

export interface Account {
  name: string;
  email?: string;
}

export function getAccount({ id, email, userMetadata }: AccountIdentity): Account {
  const name = [userMetadata?.full_name, userMetadata?.name, userMetadata?.user_name].find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
  if (typeof name === "string") {
    return { name: name.trim(), email: email === name.trim() ? undefined : email };
  }
  return { name: email || id };
}
