import type { Keyset } from "#/shared/lib/keysets";

export function revision(value: number) {
  return `r${value}`;
}

export function name(keyset: Pick<Keyset, "profile" | "colorway" | "revision">) {
  const displayName = `${keyset.profile} ${keyset.colorway}`;
  return keyset.revision === null ? displayName : `${displayName} ${revision(keyset.revision)}`;
}
