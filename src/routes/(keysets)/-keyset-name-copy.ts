import type { Keyset } from "#/shared/lib/keysets";

export function name(keyset: Pick<Keyset, "profile" | "colorway" | "revision">) {
  const displayName = `${keyset.profile} ${keyset.colorway}`;
  return keyset.revision === null ? displayName : `${displayName} ${keyset.revision}`;
}
